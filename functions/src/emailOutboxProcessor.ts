import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { defineSecret } from 'firebase-functions/params'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'

initializeApp()

const db = getFirestore()

export const MICROSOFT_TENANT_ID = defineSecret('MICROSOFT_TENANT_ID')
export const MICROSOFT_CLIENT_ID = defineSecret('MICROSOFT_CLIENT_ID')
export const MICROSOFT_CLIENT_SECRET = defineSecret('MICROSOFT_CLIENT_SECRET')
export const MICROSOFT_SENDER_EMAIL = defineSecret('MICROSOFT_SENDER_EMAIL')

interface EmailOutboxItem {
  to: string
  recipientDisplayName?: string
  subject: string
  htmlBody: string
  textBody: string
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED'
  attemptCount: number
  maxAttempts: number
}

async function getEmailToken(
  tenantId: string,
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const body = new URLSearchParams()
  body.set('client_id', clientId)
  body.set('client_secret', clientSecret)
  body.set('scope', 'https://graph.microsoft.com/.default')
  body.set('grant_type', 'client_credentials')

  const response = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  )

  if (!response.ok) {
    throw new Error(`Error de autenticación Microsoft Graph: ${response.status}`)
  }

  const data = await response.json() as { access_token?: string }
  if (!data.access_token) {
    throw new Error('Microsoft Graph no devolvió un access_token')
  }

  return data.access_token
}

export const processEmailOutbox = onDocumentCreated(
  {
    document: 'emailOutbox/{emailId}',
    secrets: [
      MICROSOFT_TENANT_ID,
      MICROSOFT_CLIENT_ID,
      MICROSOFT_CLIENT_SECRET,
      MICROSOFT_SENDER_EMAIL,
    ],
  },
  async (event) => {
    if (!event.data) return

    const emailId = event.params.emailId
    const emailRef = db.collection('emailOutbox').doc(emailId)
    const snapshot = await emailRef.get()

    if (!snapshot.exists) return

    const email = snapshot.data() as EmailOutboxItem

    if (email.status !== 'PENDING') return

    const attemptCount = (email.attemptCount ?? 0) + 1

    await emailRef.update({
      status: 'PROCESSING',
      attemptCount,
      lastAttemptAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    try {
      const tenantId = MICROSOFT_TENANT_ID.value()
      const clientId = MICROSOFT_CLIENT_ID.value()
      const clientSecret = MICROSOFT_CLIENT_SECRET.value()
      const senderEmail = MICROSOFT_SENDER_EMAIL.value()

      if (!tenantId || !clientId || !clientSecret || !senderEmail) {
        throw new Error('Faltan los secretos de Microsoft Graph')
      }

      const accessToken = await getEmailToken(tenantId, clientId, clientSecret)

      const recipientName = email.recipientDisplayName?.trim()
      const recipientAddress = recipientName
        ? { name: recipientName, address: email.to }
        : { address: email.to }

      const response = await fetch(
        `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(senderEmail)}/sendMail`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              subject: email.subject,
              body: {
                contentType: 'HTML',
                content: email.htmlBody,
              },
              toRecipients: [{ emailAddress: recipientAddress }],
            },
            saveToSentItems: true,
          }),
        },
      )

      if (!response.ok) {
        const details = await response.text()
        throw new Error(`Microsoft Graph respondió ${response.status}: ${details.slice(0, 500)}`)
      }

      await emailRef.update({
        status: 'SENT',
        sentAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastError: undefined,
      })
    } catch (error) {
      const maxAttempts = email.maxAttempts ?? 5
      const message = error instanceof Error ? error.message : 'Error desconocido'

      await emailRef.update({
        status: attemptCount >= maxAttempts ? 'FAILED' : 'PENDING',
        updatedAt: new Date().toISOString(),
        lastError: message,
      })
    }
  },
)
