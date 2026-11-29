import { getApps, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { defineSecret } from 'firebase-functions/params'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import {
  MICROSOFT_CLIENT_ID,
  MICROSOFT_CLIENT_SECRET,
  MICROSOFT_TENANT_ID,
  getGraphToken,
} from './microsoftGraph'

/*
 * index.ts importa primero otros módulos que ya inicializan Firebase
 * Admin; una segunda llamada a initializeApp() lanzaría un error.
 */
if (getApps().length === 0) {
  initializeApp()
}

const db = getFirestore()

export { MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, MICROSOFT_TENANT_ID }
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
      const senderEmail = MICROSOFT_SENDER_EMAIL.value()

      if (!senderEmail) {
        throw new Error('Falta el secreto MICROSOFT_SENDER_EMAIL')
      }

      const accessToken = await getGraphToken()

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
        lastError: FieldValue.delete(),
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
