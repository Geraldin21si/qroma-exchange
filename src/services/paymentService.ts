import {
  collection,
  doc,
  getDoc,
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
  Payment,
  Purchase,
  ReportPaymentInput,
} from '../types/purchase'

const PURCHASES_COLLECTION = 'purchases'
const PAYMENTS_COLLECTION = 'payments'
const NOTIFICATIONS_COLLECTION =
  'notifications'
const EMAIL_OUTBOX_COLLECTION =
  'emailOutbox'
const AUDIT_COLLECTION = 'auditLogs'

const IT_OPERATIONS_EMAIL =
  import.meta.env.VITE_IT_OPERATIONS_EMAIL ||
  'prueba.ti@qroma.com.pe'

function getPaymentId(purchaseId: string) {
  return `PAG-${purchaseId}`
}

function getNotificationId(
  purchaseId: string,
) {
  return `NOT-PAYMENT-REPORTED-${purchaseId}`
}

function getEmailId(purchaseId: string) {
  return `MAIL-PAYMENT-REPORTED-${purchaseId}`
}

function getAuditId(purchaseId: string) {
  return `AUD-PAYMENT-REPORTED-${purchaseId}`
}

function normalizeText(value?: string) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeMoney(value: number) {
  return Math.round(value * 100) / 100
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function validateReportPaymentInput(
  input: ReportPaymentInput,
) {
  if (
    !Number.isFinite(input.reportedAmount) ||
    input.reportedAmount <= 0
  ) {
    throw new Error(
      'El importe informado debe ser mayor que cero.',
    )
  }

  if (!normalizeText(input.operationNumber)) {
    throw new Error(
      'El número de operación es obligatorio.',
    )
  }

  const paymentDateTime = new Date(
    input.paymentDate,
  ).getTime()

  if (Number.isNaN(paymentDateTime)) {
    throw new Error(
      'La fecha del pago no es válida.',
    )
  }

  if (paymentDateTime > Date.now()) {
    throw new Error(
      'La fecha del pago no puede estar en el futuro.',
    )
  }
}

function buildPaymentReportedEmail(
  purchase: Purchase,
  payment: Payment,
) {
  const expectedAmount = formatCurrency(
    payment.expectedAmount,
  )

  const reportedAmount = formatCurrency(
    payment.reportedAmount,
  )

  const formattedPaymentDate =
    new Date(
      payment.paymentDate,
    ).toLocaleString('es-PE', {
      dateStyle: 'long',
      timeStyle: 'short',
    })

  const textBody = [
    'Se registró un pago pendiente de validación en Qroma Exchange.',
    '',
    `Compra: ${purchase.id}`,
    `Subasta: ${purchase.auctionId}`,
    `Activo: ${purchase.assetName}`,
    `Colaborador: ${purchase.buyerDisplayName}`,
    `Correo: ${purchase.buyerEmail}`,
    `Importe esperado: ${expectedAmount}`,
    `Importe informado: ${reportedAmount}`,
    `Número de operación: ${payment.operationNumber}`,
    `Entidad financiera: ${payment.financialEntity ?? 'No informada'}`,
    `Fecha del pago: ${formattedPaymentDate}`,
    `Comprobante: ${payment.evidenceFileName ?? 'No informado'}`,
    '',
    'Ingresa al Portal TI para validar u observar el pago.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #633496;">
        Pago pendiente de validación
      </h2>

      <p>
        Se registró un pago en Qroma Exchange que
        requiere revisión del área de TI.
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
            Colaborador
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
            Importe esperado
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${expectedAmount}
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Importe informado
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${reportedAmount}</strong>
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
            Fecha del pago
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            ${formattedPaymentDate}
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
        Ingresa al Portal TI para validar u observar
        el pago.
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

export async function reportPayment(
  input: ReportPaymentInput,
  session: AuthSession,
): Promise<Payment> {
  await ensureFirebaseSession()

  if (session.role !== 'COLLABORATOR') {
    throw new Error(
      'Solo el colaborador adjudicatario puede informar el pago.',
    )
  }

  validateReportPaymentInput(input)

  const paymentId = getPaymentId(
    input.purchaseId,
  )

  const notificationId =
    getNotificationId(input.purchaseId)

  const emailId =
    getEmailId(input.purchaseId)

  const auditId =
    getAuditId(input.purchaseId)

  const purchaseReference = doc(
    db,
    PURCHASES_COLLECTION,
    input.purchaseId,
  )

  const paymentReference = doc(
    db,
    PAYMENTS_COLLECTION,
    paymentId,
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

  return runTransaction(
    db,
    async (transaction) => {
      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      const existingPaymentSnapshot =
        await transaction.get(
          paymentReference,
        )

      if (!purchaseSnapshot.exists()) {
        throw new Error(
          'La compra seleccionada no existe.',
        )
      }

      const purchase =
        purchaseSnapshot.data() as Purchase

      if (
        purchase.buyerUserId !==
        session.email
      ) {
        throw new Error(
          'La compra no pertenece a la sesión actual.',
        )
      }

      if (
        purchase.status !==
          'PENDING_PAYMENT' &&
        purchase.status !==
          'PAYMENT_OBSERVED'
      ) {
        throw new Error(
          'La compra no admite un nuevo reporte de pago en su estado actual.',
        )
      }

      if (
        existingPaymentSnapshot.exists() &&
        purchase.status !==
          'PAYMENT_OBSERVED'
      ) {
        throw new Error(
          'La compra ya tiene un pago informado.',
        )
      }

      const now =
        new Date().toISOString()

      const reportedAmount =
        normalizeMoney(
          input.reportedAmount,
        )

      const payment: Payment = {
        id: paymentId,
        purchaseId: purchase.id,
        auctionId: purchase.auctionId,
        assetId: purchase.assetId,
        payerUserId:
          purchase.buyerUserId,
        payerDisplayName:
          purchase.buyerDisplayName,
        payerEmail:
          purchase.buyerEmail,
        expectedAmount:
          purchase.amount,
        reportedAmount,
        currency: 'PEN',
        status: 'REPORTED',
        operationNumber:
          normalizeText(
            input.operationNumber,
          ),
        financialEntity:
          normalizeText(
            input.financialEntity,
          ) || undefined,
        paymentDate:
          new Date(
            input.paymentDate,
          ).toISOString(),
        evidenceFileName:
          normalizeText(
            input.evidenceFileName,
          ) || undefined,
        reportedAt: now,
        reportedByUserId:
          session.email,
        observation:
          normalizeText(
            input.observations,
          ) || undefined,
        createdAt:
          existingPaymentSnapshot.exists()
            ? (
                existingPaymentSnapshot.data() as Payment
              ).createdAt
            : now,
        updatedAt: now,
      }

      const notification:
        AppNotification = {
          id: notificationId,
          eventType: 'PAYMENT_REPORTED',
          recipientType: 'IT',
          recipientEmail:
            IT_OPERATIONS_EMAIL,
          recipientDisplayName:
            'Operaciones TI',
          title:
            'Pago pendiente de validación',
          message:
            `${purchase.buyerDisplayName} informó un pago de ${formatCurrency(
              reportedAmount,
            )} para la compra ${purchase.id}.`,
          relatedEntityType: 'PAYMENT',
          relatedEntityId: payment.id,
          auctionId: purchase.auctionId,
          purchaseId: purchase.id,
          paymentId: payment.id,
          isRead: false,
          createdAt: now,
        }

      const {
        textBody,
        htmlBody,
      } = buildPaymentReportedEmail(
        purchase,
        payment,
      )

      const emailItem: EmailOutboxItem = {
        id: emailId,
        deduplicationKey:
          `PAYMENT_REPORTED:${purchase.id}:${IT_OPERATIONS_EMAIL}`,
        eventType: 'PAYMENT_REPORTED',
        recipientType: 'IT',
        to: IT_OPERATIONS_EMAIL,
        recipientDisplayName:
          'Operaciones TI',
        subject:
          `Qroma Exchange | Pago pendiente de validación | ${purchase.id}`,
        htmlBody,
        textBody,
        relatedEntityType: 'PAYMENT',
        relatedEntityId: payment.id,
        auctionId: purchase.auctionId,
        purchaseId: purchase.id,
        paymentId: payment.id,
        status: 'PENDING',
        attemptCount: 0,
        maxAttempts: 5,
        createdAt: now,
        updatedAt: now,
      }

      const auditLog: AuditLog = {
        id: auditId,
        action: 'PAYMENT_REPORTED',
        entityType: 'PAYMENT',
        entityId: payment.id,
        auctionId: purchase.auctionId,
        assetId: purchase.assetId,
        purchaseId: purchase.id,
        paymentId: payment.id,
        actorUserId:
          session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        previousState: {
          purchaseStatus:
            purchase.status,
        },
        newState: {
          purchaseStatus:
            'PAYMENT_REPORTED',
          paymentStatus: 'REPORTED',
          reportedAmount,
          operationNumber:
            payment.operationNumber,
        },
        description:
          `Pago ${payment.id} informado para la compra ${purchase.id}.`,
        createdAt: now,
      }

      transaction.set(
        paymentReference,
        payment,
        {
          merge: true,
        },
      )

      transaction.update(
        purchaseReference,
        {
          status: 'PAYMENT_REPORTED',
          paymentId: payment.id,
          updatedAt: now,
        },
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

      return payment
    },
  )
}

export async function getPaymentById(
  paymentId: string,
): Promise<Payment | null> {
  await ensureFirebaseSession()

  const snapshot = await getDoc(
    doc(
      db,
      PAYMENTS_COLLECTION,
      paymentId,
    ),
  )

  if (!snapshot.exists()) {
    return null
  }

  return snapshot.data() as Payment
}

export async function getPaymentByPurchaseId(
  purchaseId: string,
): Promise<Payment | null> {
  await ensureFirebaseSession()

  const paymentsQuery = query(
    collection(db, PAYMENTS_COLLECTION),
    where(
      'purchaseId',
      '==',
      purchaseId,
    ),
  )

  const snapshot = await getDocs(
    paymentsQuery,
  )

  const firstPayment =
    snapshot.docs[0]

  if (!firstPayment) {
    return null
  }

  return firstPayment.data() as Payment
}

export async function getReportedPayments():
  Promise<Payment[]> {
  await ensureFirebaseSession()

  const reportedPaymentsQuery = query(
    collection(db, PAYMENTS_COLLECTION),
    where('status', '==', 'REPORTED'),
  )

  const snapshot = await getDocs(
    reportedPaymentsQuery,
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
