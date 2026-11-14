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
import type { InventoryAsset } from '../types/inventory'
import type {
  AppNotification,
  EmailOutboxItem,
} from '../types/notification'
import type {
  CompleteDeliveryInput,
  ConfirmRecipientReceiptInput,
  Delivery,
  Invoice,
  Purchase,
  ScheduleDeliveryInput,
} from '../types/purchase'

const PURCHASES_COLLECTION = 'purchases'
const INVOICES_COLLECTION = 'invoices'
const DELIVERIES_COLLECTION = 'deliveries'
const INVENTORY_COLLECTION = 'inventoryAssets'

const NOTIFICATIONS_COLLECTION =
  'notifications'

const EMAIL_OUTBOX_COLLECTION =
  'emailOutbox'

const AUDIT_COLLECTION = 'auditLogs'

const ACCOUNTING_EMAIL =
  import.meta.env.VITE_ACCOUNTING_EMAIL ||
  'prueba.contabilidad@qroma.com.pe'

function normalizeText(value?: string) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function getDeliveryId(purchaseId: string) {
  return `ENT-${purchaseId}`
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(
    'es-PE',
    {
      dateStyle: 'long',
      timeStyle: 'short',
    },
  )
}

function validateScheduledDate(
  scheduledAt: string,
) {
  const scheduledTime =
    new Date(scheduledAt).getTime()

  if (Number.isNaN(scheduledTime)) {
    throw new Error(
      'La fecha de entrega no es válida.',
    )
  }

  if (scheduledTime <= Date.now()) {
    throw new Error(
      'La entrega debe programarse para una fecha futura.',
    )
  }
}

function buildDeliveryScheduledEmail(
  purchase: Purchase,
  delivery: Delivery,
) {
  const formattedDate = formatDate(
    delivery.scheduledAt,
  )

  const instructions =
    delivery.deliveryInstructions ??
    'Sin instrucciones adicionales'

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'La entrega de tu activo fue programada.',
    '',
    `Compra: ${purchase.id}`,
    `Activo: ${purchase.assetName}`,
    `Fecha y hora: ${formattedDate}`,
    `Lugar: ${delivery.deliveryLocation}`,
    `Instrucciones: ${instructions}`,
    '',
    'Ingresa a Qroma Exchange para consultar la programación.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #633496;">
        Entrega programada
      </h2>

      <p>
        Hola,
        <strong>${purchase.buyerDisplayName}</strong>:
      </p>

      <p>
        La entrega de tu activo fue programada.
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
            <strong>${purchase.id}</strong>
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
            Fecha y hora
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            <strong>${formattedDate}</strong>
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Lugar
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${delivery.deliveryLocation}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Instrucciones
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${instructions}
          </td>
        </tr>
      </table>

      <p>
        Ingresa a Qroma Exchange para consultar la
        programación.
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

function buildDeliveryCompletedEmail(
  purchase: Purchase,
  delivery: Delivery,
) {
  const deliveredAt = delivery.deliveredAt
    ? formatDate(delivery.deliveredAt)
    : 'Sin información'

  const formattedAmount = formatCurrency(
    purchase.amount,
  )

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'La entrega del activo fue validada y la operación quedó completada.',
    '',
    `Compra: ${purchase.id}`,
    `Activo: ${purchase.assetName}`,
    `Importe: ${formattedAmount}`,
    `Fecha de entrega: ${deliveredAt}`,
    `Lugar: ${delivery.deliveryLocation}`,
    '',
    'La compra y el activo fueron marcados como entregados.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #176342;">
        Entrega completada
      </h2>

      <p>
        Hola,
        <strong>${purchase.buyerDisplayName}</strong>:
      </p>

      <p>
        La entrega del activo fue validada y la
        operación quedó completada.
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
            <strong>${purchase.id}</strong>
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
            Fecha de entrega
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            <strong>${deliveredAt}</strong>
          </td>
        </tr>

        <tr>
          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            Lugar
          </td>

          <td
            style="
              padding: 8px;
              border-bottom: 1px solid #e6e8ee;
            "
          >
            ${delivery.deliveryLocation}
          </td>
        </tr>
      </table>

      <p>
        La compra y el activo fueron marcados como
        entregados.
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

export async function scheduleDelivery(
  input: ScheduleDeliveryInput,
  session: AuthSession,
): Promise<Delivery> {
  await ensureFirebaseSession()

  if (session.role !== 'IT') {
    throw new Error(
      'Solo TI puede programar la entrega.',
    )
  }

  validateScheduledDate(input.scheduledAt)

  const deliveryLocation = normalizeText(
    input.deliveryLocation,
  )

  if (!deliveryLocation) {
    throw new Error(
      'La ubicación de entrega es obligatoria.',
    )
  }

  const deliveryId = getDeliveryId(
    input.purchaseId,
  )

  const purchaseReference = doc(
    db,
    PURCHASES_COLLECTION,
    input.purchaseId,
  )

  const deliveryReference = doc(
    db,
    DELIVERIES_COLLECTION,
    deliveryId,
  )

  return runTransaction(
    db,
    async (transaction) => {
      /*
       * Todas las lecturas deben ejecutarse antes
       * de iniciar las escrituras.
       */
      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      const existingDeliverySnapshot =
        await transaction.get(
          deliveryReference,
        )

      if (!purchaseSnapshot.exists()) {
        throw new Error(
          'La compra seleccionada no existe.',
        )
      }

      if (
        existingDeliverySnapshot.exists()
      ) {
        throw new Error(
          'La compra ya tiene una entrega registrada.',
        )
      }

      const currentPurchase =
        purchaseSnapshot.data() as Purchase

      if (
        currentPurchase.status !==
        'INVOICE_AVAILABLE'
      ) {
        throw new Error(
          'La compra debe tener una factura disponible antes de programar la entrega.',
        )
      }

      if (!currentPurchase.invoiceId) {
        throw new Error(
          'La compra no contiene una factura asociada.',
        )
      }

      const invoiceReference = doc(
        db,
        INVOICES_COLLECTION,
        currentPurchase.invoiceId,
      )

      const invoiceSnapshot =
        await transaction.get(
          invoiceReference,
        )

      if (!invoiceSnapshot.exists()) {
        throw new Error(
          'La factura asociada no existe.',
        )
      }

      const invoice =
        invoiceSnapshot.data() as Invoice

      if (invoice.status !== 'AVAILABLE') {
        throw new Error(
          'La factura todavía no está disponible.',
        )
      }

      const now = new Date().toISOString()

      const delivery: Delivery = {
        id: deliveryId,
        purchaseId: currentPurchase.id,
        auctionId:
          currentPurchase.auctionId,
        assetId: currentPurchase.assetId,
        invoiceId:
          currentPurchase.invoiceId,
        assetName:
          currentPurchase.assetName,
        assetCode:
          currentPurchase.assetCode,
        buyerUserId:
          currentPurchase.buyerUserId,
        buyerDisplayName:
          currentPurchase.buyerDisplayName,
        buyerEmail:
          currentPurchase.buyerEmail,
        status: 'SCHEDULED',
        scheduledAt: new Date(
          input.scheduledAt,
        ).toISOString(),
        deliveryLocation,
        deliveryInstructions:
          normalizeText(
            input.deliveryInstructions,
          ) || undefined,
        scheduledByUserId:
          session.email,
        scheduledByDisplayName:
          session.displayName,
        recipientConfirmation: false,
        createdAt: now,
        updatedAt: now,
      }

      const updatedPurchase: Purchase = {
        ...currentPurchase,
        status: 'DELIVERY_SCHEDULED',
        deliveryId,
        updatedAt: now,
      }

      const notificationId =
        `NOT-DELIVERY-SCHEDULED-${currentPurchase.id}`

      const emailId =
        `MAIL-DELIVERY-SCHEDULED-${currentPurchase.id}`

      const auditId =
        `AUD-DELIVERY-SCHEDULED-${currentPurchase.id}`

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
          eventType: 'DELIVERY_SCHEDULED',
          recipientType: 'COLLABORATOR',
          recipientUserId:
            currentPurchase.buyerUserId,
          recipientEmail:
            currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase.buyerDisplayName,
          title: 'Entrega programada',
          message:
            `La entrega de ${currentPurchase.assetName} fue programada para ${formatDate(
              delivery.scheduledAt,
            )}.`,
          relatedEntityType: 'DELIVERY',
          relatedEntityId: delivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId: delivery.id,
          isRead: false,
          createdAt: now,
        }

      const emailBodies =
        buildDeliveryScheduledEmail(
          currentPurchase,
          delivery,
        )

      const emailItem:
        EmailOutboxItem = {
          id: emailId,
          deduplicationKey:
            `DELIVERY_SCHEDULED:${currentPurchase.id}:${currentPurchase.buyerEmail}`,
          eventType: 'DELIVERY_SCHEDULED',
          recipientType: 'COLLABORATOR',
          to: currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase.buyerDisplayName,
          subject:
            `Qroma Exchange | Entrega programada | ${currentPurchase.id}`,
          htmlBody:
            emailBodies.htmlBody,
          textBody:
            emailBodies.textBody,
          relatedEntityType: 'DELIVERY',
          relatedEntityId: delivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId: delivery.id,
          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const auditLog: AuditLog = {
        id: auditId,
        action: 'DELIVERY_SCHEDULED',
        entityType: 'DELIVERY',
        entityId: delivery.id,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        purchaseId:
          currentPurchase.id,
        paymentId:
          currentPurchase.paymentId,
        invoiceId:
          currentPurchase.invoiceId,
        deliveryId: delivery.id,
        actorUserId: session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        previousState: {
          purchaseStatus:
            currentPurchase.status,
        },
        newState: {
          purchaseStatus:
            'DELIVERY_SCHEDULED',
          deliveryStatus: 'SCHEDULED',
          scheduledAt:
            delivery.scheduledAt,
          deliveryLocation,
        },
        description:
          `Entrega ${delivery.id} programada por TI para la compra ${currentPurchase.id}.`,
        createdAt: now,
      }

      transaction.set(
        deliveryReference,
        delivery,
      )

      transaction.set(
        purchaseReference,
        updatedPurchase,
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

      return delivery
    },
  )
}

export async function getDeliveries(): Promise<
  Delivery[]
> {
  await ensureFirebaseSession()

  const snapshot = await getDocs(
    collection(
      db,
      DELIVERIES_COLLECTION,
    ),
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Delivery
    })
    .sort(
      (firstDelivery, secondDelivery) =>
        new Date(
          secondDelivery.createdAt,
        ).getTime() -
        new Date(
          firstDelivery.createdAt,
        ).getTime(),
    )
}

export async function getScheduledDeliveries():
  Promise<Delivery[]> {
  await ensureFirebaseSession()

  const deliveriesQuery = query(
    collection(
      db,
      DELIVERIES_COLLECTION,
    ),
    where('status', '==', 'SCHEDULED'),
  )

  const snapshot = await getDocs(
    deliveriesQuery,
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Delivery
    })
    .sort(
      (firstDelivery, secondDelivery) =>
        new Date(
          firstDelivery.scheduledAt,
        ).getTime() -
        new Date(
          secondDelivery.scheduledAt,
        ).getTime(),
    )
}

export async function getDeliveryById(
  deliveryId: string,
): Promise<Delivery | null> {
  await ensureFirebaseSession()

  const snapshot = await getDoc(
    doc(
      db,
      DELIVERIES_COLLECTION,
      deliveryId,
    ),
  )

  if (!snapshot.exists()) {
    return null
  }

  return snapshot.data() as Delivery
}

export async function getDeliveryByPurchaseId(
  purchaseId: string,
): Promise<Delivery | null> {
  await ensureFirebaseSession()

  const deliveriesQuery = query(
    collection(
      db,
      DELIVERIES_COLLECTION,
    ),
    where(
      'purchaseId',
      '==',
      purchaseId,
    ),
  )

  const snapshot = await getDocs(
    deliveriesQuery,
  )

  const firstDelivery =
    snapshot.docs[0]

  if (!firstDelivery) {
    return null
  }

  return firstDelivery.data() as Delivery
}

export async function confirmRecipientReceipt(
  input:
    ConfirmRecipientReceiptInput,
  session: AuthSession,
): Promise<Delivery> {
  await ensureFirebaseSession()

  if (
    session.role !==
    'COLLABORATOR'
  ) {
    throw new Error(
      'Solo el colaborador adjudicatario puede confirmar la recepción.',
    )
  }

  if (
    !input.recipientConfirmation
  ) {
    throw new Error(
      'Debes confirmar que recibiste el activo.',
    )
  }

  if (
    !input.recipientAcceptedTerms
  ) {
    throw new Error(
      'Debes aceptar la declaración de conformidad y firma.',
    )
  }

  const recipientName =
    normalizeText(
      input.recipientName,
    )

  const recipientDocument =
    normalizeText(
      input.recipientDocument,
    )

  if (!recipientName) {
    throw new Error(
      'El nombre del receptor es obligatorio.',
    )
  }

  if (!recipientDocument) {
    throw new Error(
      'El documento o identificador del receptor es obligatorio.',
    )
  }

  const recipientSignatureUrl =
    normalizeText(
      input.recipientSignatureUrl,
    )

  const recipientSignatureStoragePath =
    normalizeText(
      input.recipientSignatureStoragePath,
    )

  const recipientSignatureFileName =
    normalizeText(
      input.recipientSignatureFileName,
    )

  const recipientSignatureContentType =
    normalizeText(
      input.recipientSignatureContentType,
    )

  const recipientSignatureUploadedAt =
    normalizeText(
      input.recipientSignatureUploadedAt,
    )

  if (
    !recipientSignatureUrl ||
    !recipientSignatureStoragePath ||
    !recipientSignatureFileName ||
    !recipientSignatureUploadedAt
  ) {
    throw new Error(
      'La firma visual es obligatoria para confirmar la recepción.',
    )
  }

  if (
    !recipientSignatureStoragePath
      .startsWith(
        `delivery-signatures/${input.deliveryId}/recipient/`,
      )
  ) {
    throw new Error(
      'La firma no pertenece a la entrega seleccionada.',
    )
  }

  if (
    recipientSignatureContentType !==
      'image/png'
  ) {
    throw new Error(
      'La firma debe estar en formato PNG.',
    )
  }

  const uploadedAtTime =
    new Date(
      recipientSignatureUploadedAt,
    ).getTime()

  if (
    Number.isNaN(
      uploadedAtTime,
    )
  ) {
    throw new Error(
      'La fecha de carga de la firma no es válida.',
    )
  }

  const deliveryReference =
    doc(
      db,
      DELIVERIES_COLLECTION,
      input.deliveryId,
    )

  return runTransaction(
    db,
    async (transaction) => {
      const deliverySnapshot =
        await transaction.get(
          deliveryReference,
        )

      if (
        !deliverySnapshot.exists()
      ) {
        throw new Error(
          'La entrega seleccionada no existe.',
        )
      }

      const currentDelivery =
        deliverySnapshot.data() as
          Delivery

      if (
        normalizeText(
          currentDelivery
            .buyerUserId,
        ).toLowerCase() !==
        normalizeText(
          session.email,
        ).toLowerCase()
      ) {
        throw new Error(
          'La entrega no pertenece a la sesión actual.',
        )
      }

      if (
        currentDelivery.status !==
          'SCHEDULED'
      ) {
        throw new Error(
          'La entrega no admite confirmación en su estado actual.',
        )
      }

      if (
        new Date(
          currentDelivery.scheduledAt,
        ).getTime() >
        Date.now()
      ) {
        throw new Error(
          'La recepción no puede confirmarse antes de la fecha programada.',
        )
      }

      if (
        currentDelivery
          .recipientConfirmation ||
        currentDelivery
          .recipientSignatureStoragePath
      ) {
        throw new Error(
          'La recepción ya fue confirmada y firmada.',
        )
      }

      const now =
        new Date().toISOString()

      const confirmedDelivery:
        Delivery = {
          ...currentDelivery,

          recipientName,

          recipientDocument,

          recipientConfirmation:
            true,

          recipientConfirmedAt:
            now,

          recipientConfirmedByUserId:
            session.email
              .trim()
              .toLowerCase(),

          recipientConfirmedByDisplayName:
            session.displayName,

          recipientObservation:
            normalizeText(
              input.recipientObservation,
            ) || undefined,

          recipientSignatureUrl,

          recipientSignatureStoragePath,

          recipientSignatureFileName,

          recipientSignatureContentType:
            'image/png',

          recipientSignatureUploadedAt:
            new Date(
              recipientSignatureUploadedAt,
            ).toISOString(),

          recipientSignedAt:
            now,

          recipientSignedByUserId:
            session.email
              .trim()
              .toLowerCase(),

          recipientSignedByDisplayName:
            session.displayName,

          recipientAcceptedTerms:
            true,

          updatedAt: now,
        }

      const auditId =
        `AUD-RECIPIENT-CONFIRMED-${currentDelivery.purchaseId}`

      const auditReference =
        doc(
          db,
          AUDIT_COLLECTION,
          auditId,
        )

      const auditLog:
        AuditLog = {
          id: auditId,

          action:
            'DELIVERY_RECIPIENT_CONFIRMED',

          entityType:
            'DELIVERY',

          entityId:
            currentDelivery.id,

          auctionId:
            currentDelivery.auctionId,

          assetId:
            currentDelivery.assetId,

          purchaseId:
            currentDelivery.purchaseId,

          invoiceId:
            currentDelivery.invoiceId,

          deliveryId:
            currentDelivery.id,

          actorUserId:
            session.email,

          actorDisplayName:
            session.displayName,

          actorRole:
            session.role,

          previousState: {
            recipientConfirmation:
              Boolean(
                currentDelivery
                  .recipientConfirmation,
              ),

            recipientSignature:
              Boolean(
                currentDelivery
                  .recipientSignatureStoragePath,
              ),
          },

          newState: {
            recipientConfirmation:
              true,

            recipientName,

            recipientDocument,

            recipientConfirmedAt:
              now,

            recipientSignedAt:
              now,

            recipientSignatureStoragePath,

            recipientAcceptedTerms:
              true,
          },

          description:
            `El colaborador confirmó y firmó la recepción de la entrega ${currentDelivery.id}.`,

          createdAt: now,
        }

      transaction.set(
        deliveryReference,
        confirmedDelivery,
      )

      transaction.set(
        auditReference,
        auditLog,
        {
          merge: true,
        },
      )

      return confirmedDelivery
    },
  )
}


export async function completeDelivery(
  input: CompleteDeliveryInput,
  session: AuthSession,
): Promise<{
  delivery: Delivery
  purchase: Purchase
}> {
  await ensureFirebaseSession()

  if (session.role !== 'IT') {
    throw new Error(
      'Solo TI puede validar la entrega y cerrar la operación.',
    )
  }

  const evidenceFileName = normalizeText(
    input.evidenceFileName,
  )

  if (!evidenceFileName) {
    throw new Error(
      'La evidencia de entrega es obligatoria.',
    )
  }

  const deliveryReference = doc(
    db,
    DELIVERIES_COLLECTION,
    input.deliveryId,
  )

  return runTransaction(
    db,
    async (transaction) => {
      /*
       * Primero se consulta la entrega.
       */
      const deliverySnapshot =
        await transaction.get(
          deliveryReference,
        )

      if (!deliverySnapshot.exists()) {
        throw new Error(
          'La entrega seleccionada no existe.',
        )
      }

      const currentDelivery =
        deliverySnapshot.data() as Delivery

      if (
        currentDelivery.status !==
        'SCHEDULED'
      ) {
        throw new Error(
          'La entrega ya fue completada o no está programada.',
        )
      }

      if (
        new Date(
          currentDelivery.scheduledAt,
        ).getTime() > Date.now()
      ) {
        throw new Error(
          'No se puede cerrar la entrega antes de la fecha programada.',
        )
      }

      if (
        !currentDelivery
          .recipientConfirmation ||
        !currentDelivery
          .recipientConfirmedByUserId
      ) {
        throw new Error(
          'El colaborador todavía no ha confirmado la recepción.',
        )
      }

      const purchaseReference = doc(
        db,
        PURCHASES_COLLECTION,
        currentDelivery.purchaseId,
      )

      const assetReference = doc(
        db,
        INVENTORY_COLLECTION,
        currentDelivery.assetId,
      )

      /*
       * Después se consulta la compra y el activo.
       * Todas las lecturas terminan antes de comenzar
       * las escrituras de la transacción.
       */
      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      const assetSnapshot =
        await transaction.get(
          assetReference,
        )

      if (!purchaseSnapshot.exists()) {
        throw new Error(
          'La compra relacionada no existe.',
        )
      }

      if (!assetSnapshot.exists()) {
        throw new Error(
          'El activo relacionado no existe.',
        )
      }

      const currentPurchase =
        purchaseSnapshot.data() as Purchase

      const currentAsset =
        assetSnapshot.data() as InventoryAsset

      if (
        currentPurchase.status !==
        'DELIVERY_SCHEDULED'
      ) {
        throw new Error(
          'La compra no está pendiente de entrega.',
        )
      }

      if (
        currentAsset.assetSituation !==
        'RESERVED'
      ) {
        throw new Error(
          'El activo no se encuentra reservado para la entrega.',
        )
      }

      const now = new Date().toISOString()

      const completedDelivery: Delivery = {
        ...currentDelivery,
        status: 'COMPLETED',
        evidenceFileName,
        evidenceSharePointUrl:
          normalizeText(
            input.evidenceSharePointUrl,
          ) || undefined,
        evidenceSharePointDocumentId:
          normalizeText(
            input
              .evidenceSharePointDocumentId,
          ) || undefined,
        completionObservation:
          normalizeText(
            input.completionObservation,
          ) || undefined,
        tiValidatedAt: now,
        tiValidatedByUserId:
          session.email,
        tiValidatedByDisplayName:
          session.displayName,
        deliveredAt: now,
        deliveredByUserId:
          session.email,
        deliveredByDisplayName:
          session.displayName,
        updatedAt: now,
      }

      const completedPurchase: Purchase = {
        ...currentPurchase,
        status: 'DELIVERED',
        deliveredAt: now,
        completedAt: now,
        updatedAt: now,
      }

      const collaboratorNotificationId =
        `NOT-DELIVERY-COMPLETED-${currentPurchase.id}`

      const accountingNotificationId =
        `NOT-DELIVERY-COMPLETED-ACCOUNTING-${currentPurchase.id}`

      const collaboratorEmailId =
        `MAIL-DELIVERY-COMPLETED-${currentPurchase.id}`

      const accountingEmailId =
        `MAIL-DELIVERY-COMPLETED-ACCOUNTING-${currentPurchase.id}`

      const deliveryAuditId =
        `AUD-DELIVERY-COMPLETED-${currentPurchase.id}`

      const purchaseAuditId =
        `AUD-PURCHASE-COMPLETED-${currentPurchase.id}`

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

      const collaboratorEmailReference = doc(
        db,
        EMAIL_OUTBOX_COLLECTION,
        collaboratorEmailId,
      )

      const accountingEmailReference = doc(
        db,
        EMAIL_OUTBOX_COLLECTION,
        accountingEmailId,
      )

      const deliveryAuditReference = doc(
        db,
        AUDIT_COLLECTION,
        deliveryAuditId,
      )

      const purchaseAuditReference = doc(
        db,
        AUDIT_COLLECTION,
        purchaseAuditId,
      )

      const collaboratorNotification:
        AppNotification = {
          id: collaboratorNotificationId,
          eventType: 'DELIVERY_COMPLETED',
          recipientType: 'COLLABORATOR',
          recipientUserId:
            currentPurchase.buyerUserId,
          recipientEmail:
            currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase.buyerDisplayName,
          title: 'Entrega completada',
          message:
            `La entrega de ${currentPurchase.assetName} fue validada y la compra quedó completada.`,
          relatedEntityType: 'DELIVERY',
          relatedEntityId:
            currentDelivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId:
            currentDelivery.id,
          isRead: false,
          createdAt: now,
        }

      const accountingNotification:
        AppNotification = {
          id: accountingNotificationId,
          eventType: 'DELIVERY_COMPLETED',
          recipientType: 'ACCOUNTING',
          recipientEmail:
            ACCOUNTING_EMAIL,
          recipientDisplayName:
            'Contabilidad',
          title: 'Entrega completada',
          message:
            `TI completó la entrega de la compra ${currentPurchase.id} por ${formatCurrency(
              currentPurchase.amount,
            )}.`,
          relatedEntityType: 'DELIVERY',
          relatedEntityId:
            currentDelivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId:
            currentDelivery.id,
          isRead: false,
          createdAt: now,
        }

      const emailBodies =
        buildDeliveryCompletedEmail(
          currentPurchase,
          completedDelivery,
        )

      const collaboratorEmail:
        EmailOutboxItem = {
          id: collaboratorEmailId,
          deduplicationKey:
            `DELIVERY_COMPLETED:${currentPurchase.id}:${currentPurchase.buyerEmail}`,
          eventType:
            'DELIVERY_COMPLETED',
          recipientType:
            'COLLABORATOR',
          to: currentPurchase.buyerEmail,
          recipientDisplayName:
            currentPurchase.buyerDisplayName,
          subject:
            `Qroma Exchange | Entrega completada | ${currentPurchase.id}`,
          htmlBody:
            emailBodies.htmlBody,
          textBody:
            emailBodies.textBody,
          relatedEntityType:
            'DELIVERY',
          relatedEntityId:
            currentDelivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId:
            currentDelivery.id,
          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const accountingEmail:
        EmailOutboxItem = {
          id: accountingEmailId,
          deduplicationKey:
            `DELIVERY_COMPLETED:${currentPurchase.id}:${ACCOUNTING_EMAIL}`,
          eventType:
            'DELIVERY_COMPLETED',
          recipientType: 'ACCOUNTING',
          to: ACCOUNTING_EMAIL,
          recipientDisplayName:
            'Contabilidad',
          subject:
            `Qroma Exchange | Compra entregada | ${currentPurchase.id}`,
          htmlBody:
            emailBodies.htmlBody,
          textBody:
            emailBodies.textBody,
          relatedEntityType:
            'DELIVERY',
          relatedEntityId:
            currentDelivery.id,
          auctionId:
            currentPurchase.auctionId,
          purchaseId:
            currentPurchase.id,
          paymentId:
            currentPurchase.paymentId,
          invoiceId:
            currentPurchase.invoiceId,
          deliveryId:
            currentDelivery.id,
          status: 'PENDING',
          attemptCount: 0,
          maxAttempts: 5,
          createdAt: now,
          updatedAt: now,
        }

      const deliveryAudit: AuditLog = {
        id: deliveryAuditId,
        action: 'DELIVERY_COMPLETED',
        entityType: 'DELIVERY',
        entityId:
          currentDelivery.id,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        purchaseId:
          currentPurchase.id,
        paymentId:
          currentPurchase.paymentId,
        invoiceId:
          currentPurchase.invoiceId,
        deliveryId:
          currentDelivery.id,
        actorUserId: session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        previousState: {
          deliveryStatus:
            currentDelivery.status,
          recipientConfirmation:
            currentDelivery
              .recipientConfirmation,
        },
        newState: {
          deliveryStatus: 'COMPLETED',
          recipientConfirmation: true,
          tiValidatedAt: now,
          evidenceFileName,
        },
        description:
          `Entrega ${currentDelivery.id} validada y completada por TI.`,
        createdAt: now,
      }

      const purchaseAudit: AuditLog = {
        id: purchaseAuditId,
        action: 'PURCHASE_COMPLETED',
        entityType: 'PURCHASE',
        entityId: currentPurchase.id,
        auctionId:
          currentPurchase.auctionId,
        assetId:
          currentPurchase.assetId,
        purchaseId:
          currentPurchase.id,
        paymentId:
          currentPurchase.paymentId,
        invoiceId:
          currentPurchase.invoiceId,
        deliveryId:
          currentDelivery.id,
        actorUserId:
          'QROMA_EXCHANGE_SYSTEM',
        actorDisplayName:
          'Qroma Exchange',
        actorRole: 'SYSTEM',
        previousState: {
          purchaseStatus:
            currentPurchase.status,
          assetSituation:
            currentAsset.assetSituation,
        },
        newState: {
          purchaseStatus: 'DELIVERED',
          assetSituation: 'DELIVERED',
          completedAt: now,
        },
        description:
          `Compra ${currentPurchase.id} cerrada automáticamente después de la validación de la entrega.`,
        createdAt: now,
      }

      /*
       * Todas las escrituras se confirman juntas.
       * Si una falla, la operación completa se revierte.
       */
      transaction.set(
        deliveryReference,
        completedDelivery,
      )

      transaction.set(
        purchaseReference,
        completedPurchase,
      )

      transaction.update(
        assetReference,
        {
          assetSituation: 'DELIVERED',
          auctionEligibility:
            'NOT_ELIGIBLE',
          eligibilityReason:
            'El activo fue entregado al adjudicatario',
          currentAuctionId: null,
          updatedAt: now,
        },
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
        deliveryAuditReference,
        deliveryAudit,
        {
          merge: true,
        },
      )

      transaction.set(
        purchaseAuditReference,
        purchaseAudit,
        {
          merge: true,
        },
      )

      return {
        delivery: completedDelivery,
        purchase: completedPurchase,
      }
    },
  )
}
