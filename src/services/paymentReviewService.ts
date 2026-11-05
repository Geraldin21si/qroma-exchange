import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  where,
} from 'firebase/firestore'
import {
  db,
  ensureFirebaseSession,
} from '../config/firebase'
import type { AuditLog } from '../types/audit'
import type { AuthSession } from '../types/auth'
import type {
  AppNotification,
  EmailOutboxItem,
} from '../types/notification'
import type {
  Invoice,
  Payment,
  Purchase,
  ReviewPaymentInput,
} from '../types/purchase'

const PURCHASES_COLLECTION = 'purchases'
const PAYMENTS_COLLECTION = 'payments'
const INVOICES_COLLECTION = 'invoices'

const NOTIFICATIONS_COLLECTION =
  'notifications'

const EMAIL_OUTBOX_COLLECTION =
  'emailOutbox'

const AUDIT_COLLECTION = 'auditLogs'

const SOCIAL_SERVICES_EMAIL =
  import.meta.env
    .VITE_SOCIAL_SERVICES_EMAIL ||
  'servicios.sociales@qroma.com.pe'

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function normalizeText(value?: string) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function getInvoiceId(purchaseId: string) {
  return `FAC-${purchaseId}`
}

function getCollaboratorNotificationId(
  purchaseId: string,
  approved: boolean,
) {
  return approved
    ? `NOT-PAYMENT-VALIDATED-${purchaseId}`
    : `NOT-PAYMENT-OBSERVED-${purchaseId}`
}

function getCollaboratorEmailId(
  purchaseId: string,
  approved: boolean,
) {
  return approved
    ? `MAIL-PAYMENT-VALIDATED-${purchaseId}`
    : `MAIL-PAYMENT-OBSERVED-${purchaseId}`
}

function getSocialServicesNotificationId(
  purchaseId: string,
) {
  return `NOT-INVOICE-REQUESTED-${purchaseId}`
}

function getSocialServicesEmailId(
  purchaseId: string,
) {
  return `MAIL-INVOICE-REQUESTED-${purchaseId}`
}

function getPaymentAuditId(
  purchaseId: string,
  approved: boolean,
) {
  return approved
    ? `AUD-PAYMENT-VALIDATED-${purchaseId}`
    : `AUD-PAYMENT-OBSERVED-${purchaseId}`
}

function getInvoiceAuditId(
  purchaseId: string,
) {
  return `AUD-INVOICE-REQUESTED-${purchaseId}`
}

function buildPaymentValidatedEmail(
  purchase: Purchase,
  payment: Payment,
) {
  const formattedAmount = formatCurrency(
    payment.reportedAmount,
  )

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'El área de TI validó correctamente tu pago.',
    '',
    `Compra: ${purchase.id}`,
    `Activo: ${purchase.assetName}`,
    `Importe validado: ${formattedAmount}`,
    `Número de operación: ${payment.operationNumber}`,
    '',
    'La solicitud de factura fue enviada a Servicios Sociales.',
    '',
    'Recibirás una nueva notificación cuando la factura esté disponible.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #633496;">
        Pago validado
      </h2>

      <p>
        Hola,
        <strong>${purchase.buyerDisplayName}</strong>:
      </p>

      <p>
        El área de TI validó correctamente tu pago.
      </p>

      <table
        style="
          width: 100%;
          max-width: 650px;
          border-collapse: collapse;
          margin: 20px 0;
        "
      >
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Compra
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${purchase.id}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Activo
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.assetName}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Importe validado
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${formattedAmount}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Número de operación
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${payment.operationNumber}
          </td>
        </tr>
      </table>

      <p>
        La solicitud de factura fue enviada a
        Servicios Sociales.
      </p>

      <p>
        Recibirás una nueva notificación cuando la
        factura esté disponible.
      </p>

      <p style="font-size: 12px; color: #697087;">
        Este mensaje fue generado automáticamente.
      </p>
    </div>
  `

  return {
    textBody,
    htmlBody,
  }
}

function buildPaymentObservedEmail(
  purchase: Purchase,
  payment: Payment,
  observation: string,
) {
  const formattedAmount = formatCurrency(
    payment.reportedAmount,
  )

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'El área de TI observó la información de tu pago.',
    '',
    `Compra: ${purchase.id}`,
    `Activo: ${purchase.assetName}`,
    `Importe informado: ${formattedAmount}`,
    `Número de operación: ${payment.operationNumber}`,
    `Motivo de la observación: ${observation}`,
    '',
    'Ingresa a Qroma Exchange y vuelve a informar el pago con los datos corregidos.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #a45b15;">
        Pago observado
      </h2>

      <p>
        Hola,
        <strong>${purchase.buyerDisplayName}</strong>:
      </p>

      <p>
        El área de TI observó la información de tu
        pago.
      </p>

      <table
        style="
          width: 100%;
          max-width: 650px;
          border-collapse: collapse;
          margin: 20px 0;
        "
      >
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Compra
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${purchase.id}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Activo
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.assetName}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Importe informado
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${formattedAmount}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Motivo
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${observation}</strong>
          </td>
        </tr>
      </table>

      <p>
        Ingresa a Qroma Exchange y vuelve a informar
        el pago con los datos corregidos.
      </p>

      <p style="font-size: 12px; color: #697087;">
        Este mensaje fue generado automáticamente.
      </p>
    </div>
  `

  return {
    textBody,
    htmlBody,
  }
}

function buildInvoiceRequestEmail(
  purchase: Purchase,
  payment: Payment,
) {
  const formattedAmount = formatCurrency(
    payment.reportedAmount,
  )

  const textBody = [
    'Se solicita emitir la factura correspondiente a una adjudicación de Qroma Exchange.',
    '',
    `Compra: ${purchase.id}`,
    `Subasta: ${purchase.auctionId}`,
    `Activo: ${purchase.assetName}`,
    `Adjudicatario: ${purchase.buyerDisplayName}`,
    `Correo: ${purchase.buyerEmail}`,
    `Importe validado: ${formattedAmount}`,
    `Número de operación: ${payment.operationNumber}`,
    `Entidad financiera: ${payment.financialEntity ?? 'No informada'}`,
    `Comprobante de pago: ${payment.evidenceFileName ?? 'No informado'}`,
    '',
    'El pago fue validado por TI.',
    '',
    'La factura deberá archivarse en SharePoint, carpeta 04_Comprobantes, y asociarse a la compra indicada.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #633496;">
        Solicitud de factura
      </h2>

      <p>
        Se solicita emitir la factura correspondiente
        a una adjudicación de Qroma Exchange.
      </p>

      <table
        style="
          width: 100%;
          max-width: 680px;
          border-collapse: collapse;
          margin: 20px 0;
        "
      >
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Compra
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${purchase.id}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Subasta
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.auctionId}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Activo
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.assetName}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Adjudicatario
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.buyerDisplayName}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Correo
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${purchase.buyerEmail}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Importe validado
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${formattedAmount}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Número de operación
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${payment.operationNumber}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Entidad financiera
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${payment.financialEntity ?? 'No informada'}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Comprobante
          </td>

          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${payment.evidenceFileName ?? 'No informado'}
          </td>
        </tr>
      </table>

      <p>
        El pago fue validado por TI.
      </p>

      <p>
        La factura deberá archivarse en SharePoint,
        carpeta <strong>04_Comprobantes</strong>, y
        asociarse a la compra indicada.
      </p>

      <p style="font-size: 12px; color: #697087;">
        Este mensaje fue generado automáticamente.
      </p>
    </div>
  `

  return {
    textBody,
    htmlBody,
  }
}

export async function getPaymentsForReview():
  Promise<Payment[]> {
  await ensureFirebaseSession()

  const paymentsQuery = query(
    collection(db, PAYMENTS_COLLECTION),
    where('status', '==', 'REPORTED'),
  )

  const snapshot = await getDocs(
    paymentsQuery,
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Payment
    })
    .sort(
      (firstPayment, secondPayment) =>
        new Date(
          secondPayment.reportedAt,
        ).getTime() -
        new Date(
          firstPayment.reportedAt,
        ).getTime(),
    )
}

export async function reviewPayment(
  input: ReviewPaymentInput,
  session: AuthSession,
): Promise<{
  payment: Payment
  purchase: Purchase
  invoice: Invoice | null
}> {
  await ensureFirebaseSession()

  if (session.role !== 'IT') {
    throw new Error(
      'Solo TI puede validar u observar pagos.',
    )
  }

  const normalizedObservation =
    normalizeText(input.observation)

  if (
    !input.approved &&
    !normalizedObservation
  ) {
    throw new Error(
      'Debes indicar el motivo de la observación.',
    )
  }

  const paymentReference = doc(
    db,
    PAYMENTS_COLLECTION,
    input.paymentId,
  )

  return runTransaction(
    db,
    async (transaction) => {
      /*
       * Primera lectura: pago.
       */
      const paymentSnapshot =
        await transaction.get(
          paymentReference,
        )

      if (!paymentSnapshot.exists()) {
        throw new Error(
          'El pago seleccionado no existe.',
        )
      }

      const currentPayment =
        paymentSnapshot.data() as Payment

      if (
        currentPayment.status !== 'REPORTED'
      ) {
        throw new Error(
          'El pago ya fue revisado o no está pendiente de validación.',
        )
      }

      const purchaseReference = doc(
        db,
        PURCHASES_COLLECTION,
        currentPayment.purchaseId,
      )

      /*
       * Segunda lectura: compra relacionada.
       */
      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      if (!purchaseSnapshot.exists()) {
        throw new Error(
          'La compra relacionada no existe.',
        )
      }

      const currentPurchase =
        purchaseSnapshot.data() as Purchase

      if (
        currentPurchase.status !==
        'PAYMENT_REPORTED'
      ) {
        throw new Error(
          'La compra no tiene un pago pendiente de revisión.',
        )
      }

      const now =
        new Date().toISOString()

      if (!input.approved) {
        const observedPayment: Payment = {
          ...currentPayment,
          status: 'OBSERVED',
          reviewedAt: now,
          reviewedByUserId:
            session.email,
          reviewedByDisplayName:
            session.displayName,
          observation:
            normalizedObservation,
          updatedAt: now,
        }

        const observedPurchase: Purchase = {
          ...currentPurchase,
          status: 'PAYMENT_OBSERVED',
          updatedAt: now,
          observations:
            normalizedObservation,
        }

        const notificationId =
          getCollaboratorNotificationId(
            currentPurchase.id,
            false,
          )

        const emailId =
          getCollaboratorEmailId(
            currentPurchase.id,
            false,
          )

        const auditId =
          getPaymentAuditId(
            currentPurchase.id,
            false,
          )

        const notificationReference = doc(
          db,
          NOTIFICATIONS_COLLECTION,
          notificationId,
        )

        const emailReference = doc(
          db,
          EMAIL_OUTBOX_COLLECTION,
          emailId,
        )

        const auditReference = doc(
          db,
          AUDIT_COLLECTION,
          auditId,
        )

        const notification:
          AppNotification = {
            id: notificationId,
            eventType:
              'PAYMENT_OBSERVED',
            recipientType:
              'COLLABORATOR',
            recipientUserId:
              currentPurchase.buyerUserId,
            recipientEmail:
              currentPurchase.buyerEmail,
            recipientDisplayName:
              currentPurchase
                .buyerDisplayName,
            title: 'Pago observado',
            message:
              `TI observó tu pago para la compra ${currentPurchase.id}: ${normalizedObservation}`,
            relatedEntityType:
              'PAYMENT',
            relatedEntityId:
              currentPayment.id,
            auctionId:
              currentPurchase.auctionId,
            purchaseId:
              currentPurchase.id,
            paymentId:
              currentPayment.id,
            isRead: false,
            createdAt: now,
          }

        const {
          textBody,
          htmlBody,
        } = buildPaymentObservedEmail(
          currentPurchase,
          observedPayment,
          normalizedObservation,
        )

        const emailItem:
          EmailOutboxItem = {
            id: emailId,
            deduplicationKey:
              `PAYMENT_OBSERVED:${currentPurchase.id}:${currentPurchase.buyerEmail}`,
            eventType:
              'PAYMENT_OBSERVED',
            recipientType:
              'COLLABORATOR',
            to: currentPurchase.buyerEmail,
            recipientDisplayName:
              currentPurchase
                .buyerDisplayName,
            subject:
              `Qroma Exchange | Pago observado | ${currentPurchase.id}`,
            htmlBody,
            textBody,
            relatedEntityType:
              'PAYMENT',
            relatedEntityId:
              currentPayment.id,
            auctionId:
              currentPurchase.auctionId,
            purchaseId:
              currentPurchase.id,
            paymentId:
              currentPayment.id,
            status: 'PENDING',
            attemptCount: 0,
            maxAttempts: 5,
            createdAt: now,
            updatedAt: now,
          }

        const auditLog: AuditLog = {
          id: auditId,
          action: 'PAYMENT_OBSERVED',
          entityType: 'PAYMENT',
          entityId: currentPayment.id,
          auctionId:
            currentPurchase.auctionId,
          assetId:
            currentPurchase.assetId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPayment.id,
          actorUserId:
            session.email,
          actorDisplayName:
            session.displayName,
          actorRole: session.role,
          previousState: {
            paymentStatus:
              currentPayment.status,
            purchaseStatus:
              currentPurchase.status,
          },
          newState: {
            paymentStatus: 'OBSERVED',
            purchaseStatus:
              'PAYMENT_OBSERVED',
            observation:
              normalizedObservation,
          },
          description:
            `Pago ${currentPayment.id} observado por TI.`,
          createdAt: now,
        }

        transaction.set(
          paymentReference,
          observedPayment,
        )

        transaction.set(
          purchaseReference,
          observedPurchase,
        )

        transaction.set(
          notificationReference,
          notification,
        )

        transaction.set(
          emailReference,
          emailItem,
          {
            merge: true,
          },
        )

        transaction.set(
          auditReference,
          auditLog,
          {
            merge: true,
          },
        )

        return {
          payment: observedPayment,
          purchase: observedPurchase,
          invoice: null,
        }
      }

      const validatedPayment: Payment = {
        ...currentPayment,
        status: 'VALIDATED',
        reviewedAt: now,
        reviewedByUserId:
          session.email,
        reviewedByDisplayName:
          session.displayName,
        observation:
          normalizedObservation ||
          undefined,
        updatedAt: now,
      }

      const invoiceId =
        getInvoiceId(currentPurchase.id)

      const invoiceReference = doc(
        db,
        INVOICES_COLLECTION,
        invoiceId,
      )

      /*
       * La factura se crea con estado REQUESTED.
       * Servicios Sociales completará los datos
       * cuando emita el documento.
       */
      const invoice: Invoice = {
        id: invoiceId,
        purchaseId:
          currentPurchase.id,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        paymentId:
          currentPayment.id,
        buyerUserId:
          currentPurchase.buyerUserId,
        buyerDisplayName:
          currentPurchase.buyerDisplayName,
        buyerEmail:
          currentPurchase.buyerEmail,
        amount:
          currentPurchase.amount,
        currency: 'PEN',
        status: 'REQUESTED',
        requestedAt: now,
        requestedByUserId:
          session.email,
        createdAt: now,
        updatedAt: now,
      }

      const validatedPurchase: Purchase = {
        ...currentPurchase,
        status: 'INVOICE_REQUESTED',
        invoiceId,
        paymentValidatedAt: now,
        invoiceRequestedAt: now,
        updatedAt: now,
        observations:
          normalizedObservation ||
          currentPurchase.observations,
      }

      const collaboratorNotificationId =
        getCollaboratorNotificationId(
          currentPurchase.id,
          true,
        )

      const collaboratorEmailId =
        getCollaboratorEmailId(
          currentPurchase.id,
          true,
        )

      const socialNotificationId =
        getSocialServicesNotificationId(
          currentPurchase.id,
        )

      const socialEmailId =
        getSocialServicesEmailId(
          currentPurchase.id,
        )

      const paymentAuditId =
        getPaymentAuditId(
          currentPurchase.id,
          true,
        )

      const invoiceAuditId =
        getInvoiceAuditId(
          currentPurchase.id,
        )

      const collaboratorNotificationReference =
        doc(
          db,
          NOTIFICATIONS_COLLECTION,
          collaboratorNotificationId,
        )

      const collaboratorEmailReference = doc(
        db,
        EMAIL_OUTBOX_COLLECTION,
        collaboratorEmailId,
      )

      const socialNotificationReference = doc(
        db,
        NOTIFICATIONS_COLLECTION,
        socialNotificationId,
      )

      const socialEmailReference = doc(
        db,
        EMAIL_OUTBOX_COLLECTION,
        socialEmailId,
      )

      const paymentAuditReference = doc(
        db,
        AUDIT_COLLECTION,
        paymentAuditId,
      )

      const invoiceAuditReference = doc(
        db,
        AUDIT_COLLECTION,
        invoiceAuditId,
      )

      const collaboratorNotification:
        AppNotification = {
          id: collaboratorNotificationId,
          eventType:
            'PAYMENT_VALIDATED',
          recipientType:
            'COLLABORATOR',
          recipientUserId:
            currentPurchase.buyerUserId,
          recipientEmail:
            currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase
              .buyerDisplayName,
          title: 'Pago validado',
          message:
            `TI validó tu pago para la compra ${currentPurchase.id}. La factura fue solicitada a Servicios Sociales.`,
          relatedEntityType:
            'PAYMENT',
          relatedEntityId:
            currentPayment.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPayment.id,
          invoiceId,
          isRead: false,
          createdAt: now,
        }

      const socialNotification:
        AppNotification = {
          id: socialNotificationId,
          eventType:
            'INVOICE_REQUESTED',
          recipientType:
            'SOCIAL_SERVICES',
          recipientEmail:
            SOCIAL_SERVICES_EMAIL,
          recipientDisplayName:
            'Servicios Sociales',
          title:
            'Solicitud de factura',
          message:
            `Se requiere emitir la factura de la compra ${currentPurchase.id} por ${formatCurrency(
              currentPurchase.amount,
            )}.`,
          relatedEntityType:
            'INVOICE',
          relatedEntityId: invoiceId,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPayment.id,
          invoiceId,
          isRead: false,
          createdAt: now,
        }

      const validatedEmail =
        buildPaymentValidatedEmail(
          currentPurchase,
          validatedPayment,
        )

      const invoiceEmail =
        buildInvoiceRequestEmail(
          currentPurchase,
          validatedPayment,
        )

      const collaboratorEmail:
        EmailOutboxItem = {
          id: collaboratorEmailId,
          deduplicationKey:
            `PAYMENT_VALIDATED:${currentPurchase.id}:${currentPurchase.buyerEmail}`,
          eventType:
            'PAYMENT_VALIDATED',
          recipientType:
            'COLLABORATOR',
          to: currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase
              .buyerDisplayName,
          subject:
            `Qroma Exchange | Pago validado | ${currentPurchase.id}`,
          htmlBody:
            validatedEmail.htmlBody,
          textBody:
            validatedEmail.textBody,
          relatedEntityType:
            'PAYMENT',
          relatedEntityId:
            currentPayment.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPayment.id,
          invoiceId,
          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const socialEmail:
        EmailOutboxItem = {
          id: socialEmailId,
          deduplicationKey:
            `INVOICE_REQUESTED:${currentPurchase.id}:${SOCIAL_SERVICES_EMAIL}`,
          eventType:
            'INVOICE_REQUESTED',
          recipientType:
            'SOCIAL_SERVICES',
          to: SOCIAL_SERVICES_EMAIL,
          recipientDisplayName:
            'Servicios Sociales',
          subject:
            `Qroma Exchange | Solicitud de factura | ${currentPurchase.id}`,
          htmlBody:
            invoiceEmail.htmlBody,
          textBody:
            invoiceEmail.textBody,
          relatedEntityType:
            'INVOICE',
          relatedEntityId: invoiceId,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPayment.id,
          invoiceId,
          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const paymentAudit: AuditLog = {
        id: paymentAuditId,
        action: 'PAYMENT_VALIDATED',
        entityType: 'PAYMENT',
        entityId: currentPayment.id,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        purchaseId:
          currentPurchase.id,
        paymentId:
          currentPayment.id,
        invoiceId,
        actorUserId:
          session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        previousState: {
          paymentStatus:
            currentPayment.status,
          purchaseStatus:
            currentPurchase.status,
        },
        newState: {
          paymentStatus: 'VALIDATED',
          purchaseStatus:
            'INVOICE_REQUESTED',
        },
        description:
          `Pago ${currentPayment.id} validado por TI.`,
        createdAt: now,
      }

      const invoiceAudit: AuditLog = {
        id: invoiceAuditId,
        action: 'INVOICE_REQUESTED',
        entityType: 'INVOICE',
        entityId: invoiceId,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        purchaseId:
          currentPurchase.id,
        paymentId:
          currentPayment.id,
        invoiceId,
        actorUserId:
          session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        newState: {
          invoiceStatus: 'REQUESTED',
          recipientType:
            'SOCIAL_SERVICES',
          recipientEmail:
            SOCIAL_SERVICES_EMAIL,
        },
        description:
          `Factura ${invoiceId} solicitada automáticamente a Servicios Sociales.`,
        createdAt: now,
      }

      transaction.set(
        paymentReference,
        validatedPayment,
      )

      transaction.set(
        purchaseReference,
        validatedPurchase,
      )

      transaction.set(
        invoiceReference,
        invoice,
      )

      transaction.set(
        collaboratorNotificationReference,
        collaboratorNotification,
      )

      transaction.set(
        collaboratorEmailReference,
        collaboratorEmail,
        {
          merge: true,
        },
      )

      transaction.set(
        socialNotificationReference,
        socialNotification,
      )

      transaction.set(
        socialEmailReference,
        socialEmail,
        {
          merge: true,
        },
      )

      transaction.set(
        paymentAuditReference,
        paymentAudit,
        {
          merge: true,
        },
      )

      transaction.set(
        invoiceAuditReference,
        invoiceAudit,
        {
          merge: true,
        },
      )

      return {
        payment: validatedPayment,
        purchase: validatedPurchase,
        invoice,
      }
    },
  )
}
