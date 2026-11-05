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
import type {
  Auction,
  AuctionBid,
} from '../types/auction'
import type {
  AppNotification,
  EmailOutboxItem,
} from '../types/notification'
import type { Purchase } from '../types/purchase'

const AUCTIONS_COLLECTION = 'auctions'
const BIDS_COLLECTION = 'bids'
const PURCHASES_COLLECTION = 'purchases'
const NOTIFICATIONS_COLLECTION =
  'notifications'
const EMAIL_OUTBOX_COLLECTION =
  'emailOutbox'
const AUDIT_COLLECTION = 'auditLogs'

const PAYMENT_DEADLINE_HOURS = 48

function getPurchaseId(auctionId: string) {
  return `CMP-${auctionId}`
}

function getPurchaseNotificationId(
  auctionId: string,
) {
  return `NOT-PURCHASE-CREATED-${auctionId}`
}

function getPurchaseEmailId(
  auctionId: string,
) {
  return `MAIL-PURCHASE-CREATED-${auctionId}`
}

function getPurchaseAuditId(
  auctionId: string,
) {
  return `AUD-PURCHASE-CREATED-${auctionId}`
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function calculatePaymentDueAt(
  referenceDate: string,
) {
  const referenceTime =
    new Date(referenceDate).getTime()

  const validReferenceTime =
    Number.isNaN(referenceTime)
      ? Date.now()
      : referenceTime

  return new Date(
    validReferenceTime +
      PAYMENT_DEADLINE_HOURS *
        60 *
        60 *
        1000,
  ).toISOString()
}

function buildPurchaseEmailBody(
  purchase: Purchase,
) {
  const formattedAmount = formatCurrency(
    purchase.amount,
  )

  const formattedDeadline =
    new Date(
      purchase.paymentDueAt,
    ).toLocaleString('es-PE', {
      dateStyle: 'long',
      timeStyle: 'short',
    })

  const textBody = [
    `Hola, ${purchase.buyerDisplayName}:`,
    '',
    'Tu compra fue creada después de la adjudicación de la subasta.',
    '',
    `Compra: ${purchase.id}`,
    `Subasta: ${purchase.auctionId}`,
    `Activo: ${purchase.assetName}`,
    `Importe adjudicado: ${formattedAmount}`,
    `Fecha límite de pago: ${formattedDeadline}`,
    '',
    'Ingresa a Qroma Exchange para registrar la información de tu pago.',
    '',
    'Este mensaje fue generado automáticamente.',
  ].join('\n')

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #18213b;">
      <h2 style="color: #633496;">
        Compra creada en Qroma Exchange
      </h2>

      <p>
        Hola, <strong>${purchase.buyerDisplayName}</strong>:
      </p>

      <p>
        Tu compra fue creada después de la adjudicación
        de la subasta.
      </p>

      <table
        style="
          width: 100%;
          max-width: 620px;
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
            Importe adjudicado
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${formattedAmount}</strong>
          </td>
        </tr>

        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            Fecha límite de pago
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #e6e8ee;">
            <strong>${formattedDeadline}</strong>
          </td>
        </tr>
      </table>

      <p>
        Ingresa a Qroma Exchange para registrar la
        información de tu pago.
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

export async function ensurePurchaseForAwardedAuction(
  auctionId: string,
): Promise<Purchase> {
  await ensureFirebaseSession()

  const auctionReference = doc(
    db,
    AUCTIONS_COLLECTION,
    auctionId,
  )

  const purchaseId =
    getPurchaseId(auctionId)

  const notificationId =
    getPurchaseNotificationId(auctionId)

  const emailId =
    getPurchaseEmailId(auctionId)

  const auditId =
    getPurchaseAuditId(auctionId)

  const purchaseReference = doc(
    db,
    PURCHASES_COLLECTION,
    purchaseId,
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
      /*
       * Todas las lecturas se ejecutan antes de las
       * escrituras de la transacción.
       */
      const auctionSnapshot =
        await transaction.get(
          auctionReference,
        )

      const purchaseSnapshot =
        await transaction.get(
          purchaseReference,
        )

      if (purchaseSnapshot.exists()) {
        return (
          purchaseSnapshot.data() as Purchase
        )
      }

      if (!auctionSnapshot.exists()) {
        throw new Error(
          'La subasta adjudicada no existe.',
        )
      }

      const auction =
        auctionSnapshot.data() as Auction

      if (auction.status !== 'AWARDED') {
        throw new Error(
          'Solo se puede crear una compra para una subasta adjudicada.',
        )
      }

      if (
        !auction.winnerUserId ||
        !auction.winningBidId ||
        auction.winningAmount === undefined
      ) {
        throw new Error(
          'La subasta no contiene un ganador completo.',
        )
      }

      const winningBidReference = doc(
        db,
        BIDS_COLLECTION,
        auction.winningBidId,
      )

      const winningBidSnapshot =
        await transaction.get(
          winningBidReference,
        )

      if (!winningBidSnapshot.exists()) {
        throw new Error(
          'La oferta ganadora no existe.',
        )
      }

      const winningBid =
        winningBidSnapshot.data() as AuctionBid

      if (
        winningBid.bidderUserId !==
        auction.winnerUserId
      ) {
        throw new Error(
          'La identidad de la oferta ganadora no coincide con la adjudicación.',
        )
      }

      if (
        winningBid.amount !==
        auction.winningAmount
      ) {
        throw new Error(
          'El importe de la oferta ganadora no coincide con la adjudicación.',
        )
      }

      const now =
        new Date().toISOString()

      const paymentDueAt =
        calculatePaymentDueAt(
          auction.closedAt ?? now,
        )

      const purchase: Purchase = {
        id: purchaseId,
        auctionId: auction.id,
        assetId: auction.assetId,
        winningBidId: winningBid.id,
        assetName: auction.assetName,
        assetCode: auction.assetCode,
        buyerUserId:
          winningBid.bidderUserId,
        buyerDisplayName:
          winningBid.bidderDisplayName,
        buyerEmail:
          winningBid.bidderEmail,
        amount: auction.winningAmount,
        currency: 'PEN',
        status: 'PENDING_PAYMENT',
        createdAt: now,
        updatedAt: now,
        paymentDueAt,
      }

      const notification:
        AppNotification = {
          id: notificationId,
          eventType: 'PURCHASE_CREATED',
          recipientType: 'COLLABORATOR',
          recipientUserId:
            purchase.buyerUserId,
          recipientEmail:
            purchase.buyerEmail,
          recipientDisplayName:
            purchase.buyerDisplayName,
          title:
            'Compra pendiente de pago',
          message:
            `Ganaste la subasta de ${purchase.assetName} por ${formatCurrency(
              purchase.amount,
            )}. Registra el pago antes de la fecha límite.`,
          relatedEntityType: 'PURCHASE',
          relatedEntityId: purchase.id,
          auctionId: purchase.auctionId,
          purchaseId: purchase.id,
          isRead: false,
          createdAt: now,
        }

      const {
        textBody,
        htmlBody,
      } = buildPurchaseEmailBody(purchase)

      const emailItem: EmailOutboxItem = {
        id: emailId,
        deduplicationKey:
          `PURCHASE_CREATED:${purchase.id}:${purchase.buyerEmail}`,
        eventType: 'PURCHASE_CREATED',
        recipientType: 'COLLABORATOR',
        to: purchase.buyerEmail,
        recipientDisplayName:
          purchase.buyerDisplayName,
        subject:
          `Qroma Exchange | Compra pendiente de pago | ${purchase.id}`,
        htmlBody,
        textBody,
        relatedEntityType: 'PURCHASE',
        relatedEntityId: purchase.id,
        auctionId: purchase.auctionId,
        purchaseId: purchase.id,
        status: 'PENDING',
        attemptCount: 0,
        maxAttempts: 5,
        createdAt: now,
        updatedAt: now,
      }

      const auditLog: AuditLog = {
        id: auditId,
        action: 'PURCHASE_CREATED',
        entityType: 'PURCHASE',
        entityId: purchase.id,
        auctionId: purchase.auctionId,
        assetId: purchase.assetId,
        purchaseId: purchase.id,
        actorUserId: 'QROMA_EXCHANGE_SYSTEM',
        actorDisplayName:
          'Qroma Exchange',
        actorRole: 'SYSTEM',
        newState: {
          status: purchase.status,
          buyerUserId:
            purchase.buyerUserId,
          amount: purchase.amount,
          paymentDueAt:
            purchase.paymentDueAt,
        },
        description:
          `Compra ${purchase.id} creada automáticamente para la subasta ${purchase.auctionId}.`,
        createdAt: now,
      }

      transaction.set(
        purchaseReference,
        purchase,
      )

      transaction.set(
        notificationReference,
        notification,
      )

      transaction.set(
        emailReference,
        emailItem,
      )

      transaction.set(
        auditReference,
        auditLog,
      )

      transaction.update(
        auctionReference,
        {
          purchaseId: purchase.id,
          updatedAt: now,
        },
      )

      return purchase
    },
  )
}

export async function getPurchaseById(
  purchaseId: string,
): Promise<Purchase | null> {
  await ensureFirebaseSession()

  const snapshot = await getDoc(
    doc(
      db,
      PURCHASES_COLLECTION,
      purchaseId,
    ),
  )

  if (!snapshot.exists()) {
    return null
  }

  return snapshot.data() as Purchase
}

export async function getPurchases():
  Promise<Purchase[]> {
  await ensureFirebaseSession()

  const snapshot = await getDocs(
    collection(db, PURCHASES_COLLECTION),
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Purchase
    })
    .sort(
      (firstPurchase, secondPurchase) =>
        new Date(
          secondPurchase.createdAt,
        ).getTime() -
        new Date(
          firstPurchase.createdAt,
        ).getTime(),
    )
}

export async function getCollaboratorPurchases(
  userId: string,
): Promise<Purchase[]> {
  await ensureFirebaseSession()

  const purchasesQuery = query(
    collection(db, PURCHASES_COLLECTION),
    where('buyerUserId', '==', userId),
  )

  const snapshot = await getDocs(
    purchasesQuery,
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Purchase
    })
    .sort(
      (firstPurchase, secondPurchase) =>
        new Date(
          secondPurchase.createdAt,
        ).getTime() -
        new Date(
          firstPurchase.createdAt,
        ).getTime(),
    )
}

export async function synchronizeAwardedPurchases():
  Promise<Purchase[]> {
  await ensureFirebaseSession()

  const auctionsSnapshot =
    await getDocs(
      collection(
        db,
        AUCTIONS_COLLECTION,
      ),
    )

  const awardedAuctions =
    auctionsSnapshot.docs
      .map((documentSnapshot) => {
        return documentSnapshot.data() as Auction
      })
      .filter(
        (auction) =>
          auction.status === 'AWARDED',
      )

  const purchases =
    await Promise.all(
      awardedAuctions.map((auction) =>
        ensurePurchaseForAwardedAuction(
          auction.id,
        ),
      ),
    )

  return purchases.sort(
    (firstPurchase, secondPurchase) =>
      new Date(
        secondPurchase.createdAt,
      ).getTime() -
      new Date(
        firstPurchase.createdAt,
      ).getTime(),
  )
}
