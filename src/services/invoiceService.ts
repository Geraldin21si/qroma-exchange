import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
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
  Purchase,
  RegisterInvoiceInput,
} from '../types/purchase'

const INVOICES_COLLECTION =
  'invoices'

const PURCHASES_COLLECTION =
  'purchases'

const NOTIFICATIONS_COLLECTION =
  'notifications'

const EMAIL_OUTBOX_COLLECTION =
  'emailOutbox'

const AUDIT_COLLECTION =
  'auditLogs'

const ACCOUNTING_EMAIL =
  import.meta.env
    .VITE_ACCOUNTING_EMAIL ||
  'prueba.contabilidad@qroma.com.pe'

export interface InvoiceDocumentData {
  documentUrl: string
  documentStoragePath: string
  documentFileName: string
  documentContentType: string
  documentUploadedAt: string
  documentUploadedByUserId: string
}

export interface RegisterInvoiceWithDocumentInput
  extends RegisterInvoiceInput,
    InvoiceDocumentData {}

export interface RepairInvoiceDocumentInput
  extends InvoiceDocumentData {
  invoiceId: string
}

interface InvoiceWithDocument
  extends Invoice {
  documentUrl?: string
  documentStoragePath?: string
  documentFileName?: string
  documentContentType?: string
  documentUploadedAt?: string
  documentUploadedByUserId?: string
}

function normalizeText(
  value?: string,
) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeEmail(
  value: string,
) {
  return value
    .trim()
    .toLowerCase()
}

function formatCurrency(
  value: number,
) {
  return new Intl.NumberFormat(
    'es-PE',
    {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
    },
  ).format(value)
}

function validateDocumentData(
  input: InvoiceDocumentData,
) {
  if (
    !normalizeText(
      input.documentUrl,
    )
  ) {
    throw new Error(
      'La URL del PDF es obligatoria.',
    )
  }

  try {
    const documentUrl =
      new URL(
        input.documentUrl.trim(),
      )

    if (
      documentUrl.protocol !==
      'https:'
    ) {
      throw new Error()
    }
  } catch {
    throw new Error(
      'La URL del PDF no es válida.',
    )
  }

  const normalizedStoragePath =
    normalizeText(
      input.documentStoragePath,
    )

  if (
    !normalizedStoragePath.startsWith(
      'invoice-documents/',
    )
  ) {
    throw new Error(
      'La ruta del PDF no pertenece al almacenamiento de facturas.',
    )
  }

  const normalizedFileName =
    normalizeText(
      input.documentFileName,
    )

  if (
    !normalizedFileName
      .toLowerCase()
      .endsWith('.pdf')
  ) {
    throw new Error(
      'El archivo de la factura debe ser un PDF.',
    )
  }

  if (
    normalizeText(
      input.documentContentType,
    ) !== 'application/pdf'
  ) {
    throw new Error(
      'El tipo de contenido de la factura debe ser application/pdf.',
    )
  }

  const uploadedAt =
    new Date(
      input.documentUploadedAt,
    ).getTime()

  if (
    Number.isNaN(uploadedAt)
  ) {
    throw new Error(
      'La fecha de carga del PDF no es válida.',
    )
  }

  if (
    !normalizeText(
      input.documentUploadedByUserId,
    )
  ) {
    throw new Error(
      'No se pudo identificar al usuario que cargó el PDF.',
    )
  }
}

function validateInvoiceInput(
  input:
    RegisterInvoiceWithDocumentInput,
) {
  if (
    !normalizeText(
      input.invoiceNumber,
    )
  ) {
    throw new Error(
      'El número de factura es obligatorio.',
    )
  }

  const issueDateTime =
    new Date(
      input.issueDate,
    ).getTime()

  if (
    Number.isNaN(
      issueDateTime,
    )
  ) {
    throw new Error(
      'La fecha de emisión no es válida.',
    )
  }

  if (
    issueDateTime >
    Date.now()
  ) {
    throw new Error(
      'La fecha de emisión no puede estar en el futuro.',
    )
  }

  if (
    !normalizeText(
      input.sharePointFileName,
    )
  ) {
    throw new Error(
      'El nombre del archivo de la factura es obligatorio.',
    )
  }

  validateDocumentData(input)
}

function buildInvoiceAvailableEmail(
  purchase: Purchase,
  invoice: InvoiceWithDocument,
) {
  const formattedAmount =
    formatCurrency(
      purchase.amount,
    )

  const formattedIssueDate =
    invoice.issueDate
      ? new Date(
          invoice.issueDate,
        ).toLocaleDateString(
          'es-PE',
          {
            dateStyle: 'long',
          },
        )
      : 'Sin información'

  const fileName =
    invoice.documentFileName ??
    invoice.sharePointFileName ??
    'Factura PDF'

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'La factura de tu compra ya está disponible.',
    '',
    `Compra: ${purchase.id}`,
    `Activo: ${purchase.assetName}`,
    `Factura: ${invoice.invoiceNumber}`,
    `Fecha de emisión: ${formattedIssueDate}`,
    `Importe: ${formattedAmount}`,
    `Archivo: ${fileName}`,
    '',
    'Puedes visualizar y descargar el PDF desde Qroma Exchange.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div
      style="
        font-family: Arial, sans-serif;
        color: #18213b;
      "
    >
      <h2 style="color: #633496;">
        Factura disponible
      </h2>

      <p>
        Hola,
        <strong>
          ${purchase.buyerDisplayName}
        </strong>:
      </p>

      <p>
        La factura de tu compra ya está
        disponible en Qroma Exchange.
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
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Compra
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            <strong>
              ${purchase.id}
            </strong>
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Activo
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${purchase.assetName}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Factura
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            <strong>
              ${invoice.invoiceNumber}
            </strong>
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Fecha de emisión
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${formattedIssueDate}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Importe
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${formattedAmount}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Archivo
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${fileName}
          </td>
        </tr>
      </table>

      <p>
        Puedes visualizar y descargar el PDF
        desde el portal del colaborador.
      </p>

      <p
        style="
          font-size: 12px;
          color: #697087;
        "
      >
        Este mensaje fue generado
        automáticamente.
      </p>
    </div>
  `

  return {
    textBody,
    htmlBody,
  }
}

export async function getRequestedInvoices():
  Promise<Invoice[]> {
  await ensureFirebaseSession()

  const invoicesQuery =
    query(
      collection(
        db,
        INVOICES_COLLECTION,
      ),
      where(
        'status',
        '==',
        'REQUESTED',
      ),
    )

  const snapshot =
    await getDocs(
      invoicesQuery,
    )

  return snapshot.docs
    .map(
      (documentSnapshot) => {
        return {
          id:
            documentSnapshot.id,

          ...documentSnapshot.data(),
        } as Invoice
      },
    )
    .sort(
      (
        firstInvoice,
        secondInvoice,
      ) =>
        new Date(
          secondInvoice
            .requestedAt ??
            secondInvoice.createdAt,
        ).getTime() -
        new Date(
          firstInvoice
            .requestedAt ??
            firstInvoice.createdAt,
        ).getTime(),
    )
}

export async function getAvailableInvoices():
  Promise<Invoice[]> {
  await ensureFirebaseSession()

  const invoicesQuery =
    query(
      collection(
        db,
        INVOICES_COLLECTION,
      ),
      where(
        'status',
        '==',
        'AVAILABLE',
      ),
    )

  const snapshot =
    await getDocs(
      invoicesQuery,
    )

  return snapshot.docs
    .map(
      (documentSnapshot) => {
        return {
          id:
            documentSnapshot.id,

          ...documentSnapshot.data(),
        } as Invoice
      },
    )
    .sort(
      (
        firstInvoice,
        secondInvoice,
      ) =>
        new Date(
          firstInvoice.registeredAt ??
            firstInvoice.updatedAt,
        ).getTime() -
        new Date(
          secondInvoice.registeredAt ??
            secondInvoice.updatedAt,
        ).getTime(),
    )
}

export async function getInvoices():
  Promise<Invoice[]> {
  await ensureFirebaseSession()

  const snapshot =
    await getDocs(
      collection(
        db,
        INVOICES_COLLECTION,
      ),
    )

  return snapshot.docs
    .map(
      (documentSnapshot) => {
        return {
          id:
            documentSnapshot.id,

          ...documentSnapshot.data(),
        } as Invoice
      },
    )
    .sort(
      (
        firstInvoice,
        secondInvoice,
      ) =>
        new Date(
          secondInvoice.updatedAt,
        ).getTime() -
        new Date(
          firstInvoice.updatedAt,
        ).getTime(),
    )
}

export async function getInvoiceById(
  invoiceId: string,
): Promise<Invoice | null> {
  await ensureFirebaseSession()

  const invoiceSnapshot =
    await getDoc(
      doc(
        db,
        INVOICES_COLLECTION,
        invoiceId,
      ),
    )

  if (
    !invoiceSnapshot.exists()
  ) {
    return null
  }

  return {
    id:
      invoiceSnapshot.id,

    ...invoiceSnapshot.data(),
  } as Invoice
}

export async function registerInvoice(
  input:
    RegisterInvoiceWithDocumentInput,
  session: AuthSession,
): Promise<{
  invoice: Invoice
  purchase: Purchase
}> {
  await ensureFirebaseSession()

  if (
    session.role !==
    'SOCIAL_SERVICES'
  ) {
    throw new Error(
      'Solo Servicios Sociales puede registrar la factura.',
    )
  }

  validateInvoiceInput(input)

  const purchaseReference =
    doc(
      db,
      PURCHASES_COLLECTION,
      input.purchaseId,
    )

  return runTransaction(
    db,
    async (transaction) => {
      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      if (
        !purchaseSnapshot.exists()
      ) {
        throw new Error(
          'La compra relacionada no existe.',
        )
      }

      const currentPurchase =
        purchaseSnapshot.data() as
          Purchase

      if (
        currentPurchase.status !==
        'INVOICE_REQUESTED'
      ) {
        throw new Error(
          'La compra no tiene una factura pendiente de emisión.',
        )
      }

      if (
        !currentPurchase.invoiceId
      ) {
        throw new Error(
          'La compra no contiene una solicitud de factura.',
        )
      }

      const invoiceReference =
        doc(
          db,
          INVOICES_COLLECTION,
          currentPurchase.invoiceId,
        )

      const invoiceSnapshot =
        await transaction.get(
          invoiceReference,
        )

      if (
        !invoiceSnapshot.exists()
      ) {
        throw new Error(
          'La solicitud de factura no existe.',
        )
      }

      const currentInvoice =
        invoiceSnapshot.data() as
          Invoice

      if (
        currentInvoice.status !==
        'REQUESTED'
      ) {
        throw new Error(
          'La factura ya fue registrada o no está pendiente.',
        )
      }

      const now =
        new Date().toISOString()

      const invoice:
        InvoiceWithDocument = {
          ...currentInvoice,

          status:
            'AVAILABLE',

          invoiceNumber:
            normalizeText(
              input.invoiceNumber,
            ),

          issueDate:
            new Date(
              input.issueDate,
            ).toISOString(),

          sharePointFileName:
            normalizeText(
              input.sharePointFileName,
            ),

          sharePointDocumentId:
            normalizeText(
              input.sharePointDocumentId,
            ) || undefined,

          sharePointWebUrl:
            normalizeText(
              input.sharePointWebUrl,
            ) || undefined,

          documentUrl:
            normalizeText(
              input.documentUrl,
            ),

          documentStoragePath:
            normalizeText(
              input.documentStoragePath,
            ),

          documentFileName:
            normalizeText(
              input.documentFileName,
            ),

          documentContentType:
            normalizeText(
              input.documentContentType,
            ),

          documentUploadedAt:
            new Date(
              input.documentUploadedAt,
            ).toISOString(),

          documentUploadedByUserId:
            normalizeEmail(
              input.documentUploadedByUserId,
            ),

          issuedAt: now,
          registeredAt: now,

          registeredByUserId:
            normalizeEmail(
              session.email,
            ),

          observation:
            normalizeText(
              input.observation,
            ) || undefined,

          updatedAt: now,
        }

      const purchase: Purchase = {
        ...currentPurchase,

        status:
          'INVOICE_AVAILABLE',

        invoiceAvailableAt:
          now,

        updatedAt:
          now,
      }

      const collaboratorNotificationId =
        `NOT-INVOICE-AVAILABLE-${purchase.id}`

      const accountingNotificationId =
        `NOT-INVOICE-AVAILABLE-ACCOUNTING-${purchase.id}`

      const collaboratorEmailId =
        `MAIL-INVOICE-AVAILABLE-${purchase.id}`

      const accountingEmailId =
        `MAIL-INVOICE-AVAILABLE-ACCOUNTING-${purchase.id}`

      const auditId =
        `AUD-INVOICE-AVAILABLE-${purchase.id}`

      const collaboratorNotificationReference =
        doc(
          db,
          NOTIFICATIONS_COLLECTION,
          collaboratorNotificationId,
        )

      const accountingNotificationReference =
        doc(
          db,
          NOTIFICATIONS_COLLECTION,
          accountingNotificationId,
        )

      const collaboratorEmailReference =
        doc(
          db,
          EMAIL_OUTBOX_COLLECTION,
          collaboratorEmailId,
        )

      const accountingEmailReference =
        doc(
          db,
          EMAIL_OUTBOX_COLLECTION,
          accountingEmailId,
        )

      const auditReference =
        doc(
          db,
          AUDIT_COLLECTION,
          auditId,
        )

      const collaboratorNotification:
        AppNotification = {
          id:
            collaboratorNotificationId,

          eventType:
            'INVOICE_AVAILABLE',

          recipientType:
            'COLLABORATOR',

          recipientUserId:
            purchase.buyerUserId,

          recipientEmail:
            purchase.buyerEmail,

          recipientDisplayName:
            purchase.buyerDisplayName,

          title:
            'Factura disponible',

          message:
            `La factura ${invoice.invoiceNumber} de la compra ${purchase.id} ya está disponible para visualizar y descargar.`,

          relatedEntityType:
            'INVOICE',

          relatedEntityId:
            invoice.id,

          auctionId:
            purchase.auctionId,

          purchaseId:
            purchase.id,

          paymentId:
            purchase.paymentId,

          invoiceId:
            invoice.id,

          isRead: false,

          createdAt: now,
        }

      const accountingNotification:
        AppNotification = {
          id:
            accountingNotificationId,

          eventType:
            'INVOICE_AVAILABLE',

          recipientType:
            'ACCOUNTING',

          recipientEmail:
            ACCOUNTING_EMAIL,

          recipientDisplayName:
            'Contabilidad',

          title:
            'Factura disponible',

          message:
            `Servicios Sociales registró la factura ${invoice.invoiceNumber} de la compra ${purchase.id}.`,

          relatedEntityType:
            'INVOICE',

          relatedEntityId:
            invoice.id,

          auctionId:
            purchase.auctionId,

          purchaseId:
            purchase.id,

          paymentId:
            purchase.paymentId,

          invoiceId:
            invoice.id,

          isRead: false,

          createdAt: now,
        }

      const emailBodies =
        buildInvoiceAvailableEmail(
          purchase,
          invoice,
        )

      const collaboratorEmail:
        EmailOutboxItem = {
          id:
            collaboratorEmailId,

          deduplicationKey:
            `INVOICE_AVAILABLE:${purchase.id}:${purchase.buyerEmail}`,

          eventType:
            'INVOICE_AVAILABLE',

          recipientType:
            'COLLABORATOR',

          to:
            purchase.buyerEmail,

          recipientDisplayName:
            purchase.buyerDisplayName,

          subject:
            `Qroma Exchange | Factura disponible | ${purchase.id}`,

          htmlBody:
            emailBodies.htmlBody,

          textBody:
            emailBodies.textBody,

          relatedEntityType:
            'INVOICE',

          relatedEntityId:
            invoice.id,

          auctionId:
            purchase.auctionId,

          purchaseId:
            purchase.id,

          paymentId:
            purchase.paymentId,

          invoiceId:
            invoice.id,

          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const accountingEmail:
        EmailOutboxItem = {
          id:
            accountingEmailId,

          deduplicationKey:
            `INVOICE_AVAILABLE:${purchase.id}:${ACCOUNTING_EMAIL}`,

          eventType:
            'INVOICE_AVAILABLE',

          recipientType:
            'ACCOUNTING',

          to:
            ACCOUNTING_EMAIL,

          recipientDisplayName:
            'Contabilidad',

          subject:
            `Qroma Exchange | Factura registrada | ${purchase.id}`,

          htmlBody:
            emailBodies.htmlBody,

          textBody:
            emailBodies.textBody,

          relatedEntityType:
            'INVOICE',

          relatedEntityId:
            invoice.id,

          auctionId:
            purchase.auctionId,

          purchaseId:
            purchase.id,

          paymentId:
            purchase.paymentId,

          invoiceId:
            invoice.id,

          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const auditLog:
        AuditLog = {
          id: auditId,

          action:
            'INVOICE_AVAILABLE',

          entityType:
            'INVOICE',

          entityId:
            invoice.id,

          auctionId:
            purchase.auctionId,

          assetId:
            purchase.assetId,

          purchaseId:
            purchase.id,

          paymentId:
            purchase.paymentId,

          invoiceId:
            invoice.id,

          actorUserId:
            session.email,

          actorDisplayName:
            session.displayName,

          actorRole:
            session.role,

          previousState: {
            invoiceStatus:
              currentInvoice.status,

            purchaseStatus:
              currentPurchase.status,
          },

          newState: {
            invoiceStatus:
              'AVAILABLE',

            purchaseStatus:
              'INVOICE_AVAILABLE',

            invoiceNumber:
              invoice.invoiceNumber,

            documentFileName:
              invoice.documentFileName,

            documentStoragePath:
              invoice.documentStoragePath,
          },

          description:
            `Factura ${invoice.invoiceNumber} registrada por Servicios Sociales para la compra ${purchase.id}.`,

          createdAt: now,
        }

      transaction.set(
        invoiceReference,
        invoice,
      )

      transaction.set(
        purchaseReference,
        purchase,
      )

      transaction.set(
        collaboratorNotificationReference,
        collaboratorNotification,
      )

      transaction.set(
        accountingNotificationReference,
        accountingNotification,
      )

      transaction.set(
        collaboratorEmailReference,
        collaboratorEmail,
        {
          merge: true,
        },
      )

      transaction.set(
        accountingEmailReference,
        accountingEmail,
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
        invoice:
          invoice as Invoice,

        purchase,
      }
    },
  )
}

/*
 * Permite adjuntar o reemplazar el PDF de una
 * factura ya emitida, sin modificar el número,
 * el importe ni el estado de la compra.
 *
 * Esta función será utilizada por la futura
 * pantalla "Facturas emitidas".
 */
export async function repairInvoiceDocument(
  input:
    RepairInvoiceDocumentInput,
  session: AuthSession,
): Promise<Invoice> {
  await ensureFirebaseSession()

  if (
    session.role !==
    'SOCIAL_SERVICES'
  ) {
    throw new Error(
      'Solo Servicios Sociales puede adjuntar o reemplazar el PDF.',
    )
  }

  validateDocumentData(input)

  const invoiceReference =
    doc(
      db,
      INVOICES_COLLECTION,
      input.invoiceId,
    )

  const invoiceSnapshot =
    await getDoc(
      invoiceReference,
    )

  if (
    !invoiceSnapshot.exists()
  ) {
    throw new Error(
      'La factura seleccionada no existe.',
    )
  }

  const currentInvoice =
    invoiceSnapshot.data() as
      InvoiceWithDocument

  if (
    currentInvoice.status !==
      'AVAILABLE' &&
    currentInvoice.status !==
      'ISSUED'
  ) {
    throw new Error(
      'Solo se puede adjuntar el PDF a una factura emitida o disponible.',
    )
  }

  const now =
    new Date().toISOString()

  await updateDoc(
    invoiceReference,
    {
      documentUrl:
        normalizeText(
          input.documentUrl,
        ),

      documentStoragePath:
        normalizeText(
          input.documentStoragePath,
        ),

      documentFileName:
        normalizeText(
          input.documentFileName,
        ),

      documentContentType:
        normalizeText(
          input.documentContentType,
        ),

      documentUploadedAt:
        new Date(
          input.documentUploadedAt,
        ).toISOString(),

      documentUploadedByUserId:
        normalizeEmail(
          input.documentUploadedByUserId,
        ),

      sharePointFileName:
        normalizeText(
          input.documentFileName,
        ),

      updatedAt: now,
    },
  )

  const updatedInvoice:
    InvoiceWithDocument = {
      ...currentInvoice,

      documentUrl:
        normalizeText(
          input.documentUrl,
        ),

      documentStoragePath:
        normalizeText(
          input.documentStoragePath,
        ),

      documentFileName:
        normalizeText(
          input.documentFileName,
        ),

      documentContentType:
        normalizeText(
          input.documentContentType,
        ),

      documentUploadedAt:
        new Date(
          input.documentUploadedAt,
        ).toISOString(),

      documentUploadedByUserId:
        normalizeEmail(
          input.documentUploadedByUserId,
        ),

      sharePointFileName:
        normalizeText(
          input.documentFileName,
        ),

      updatedAt: now,
    }

  return updatedInvoice as Invoice
}
