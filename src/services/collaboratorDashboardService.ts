import {
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore'
import {
  db,
  ensureFirebaseSession,
} from '../config/firebase'
import {
  synchronizeAuctionStatuses,
} from './auctionService'
import {
  getCollaboratorPurchases,
} from './purchaseService'
import type {
  Auction,
  AuctionBid,
} from '../types/auction'
import type {
  Purchase,
  PurchaseStatus,
} from '../types/purchase'

const BIDS_COLLECTION = 'bids'

export type CollaboratorActivityType =
  | 'BID_REGISTERED'
  | 'BID_LEADING'
  | 'PURCHASE_CREATED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_VALIDATED'
  | 'INVOICE_REQUESTED'
  | 'INVOICE_AVAILABLE'
  | 'DELIVERY_SCHEDULED'
  | 'DELIVERY_COMPLETED'
  | 'PURCHASE_CANCELLED'

export interface CollaboratorActivityItem {
  id: string
  type: CollaboratorActivityType
  title: string
  description: string
  occurredAt: string

  auctionId?: string
  purchaseId?: string
  assetId?: string
  assetName?: string
}

export interface CollaboratorDashboardData {
  activeAuctions: number

  participatedAuctions: number
  leadingAuctions: number

  pendingPurchases: number
  completedPurchases: number

  availableDocuments: number
  scheduledDeliveries: number

  recentActivity:
    CollaboratorActivityItem[]

  lastUpdatedAt: string
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

function getPurchaseActivityType(
  status: PurchaseStatus,
): CollaboratorActivityType {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'PAYMENT_PENDING'

    case 'PAYMENT_REPORTED':
    case 'PAYMENT_OBSERVED':
      return 'PAYMENT_REPORTED'

    case 'PAYMENT_VALIDATED':
      return 'PAYMENT_VALIDATED'

    case 'INVOICE_REQUESTED':
      return 'INVOICE_REQUESTED'

    case 'INVOICE_AVAILABLE':
      return 'INVOICE_AVAILABLE'

    case 'DELIVERY_SCHEDULED':
      return 'DELIVERY_SCHEDULED'

    case 'DELIVERED':
      return 'DELIVERY_COMPLETED'

    case 'CANCELLED':
      return 'PURCHASE_CANCELLED'

    default:
      return 'PURCHASE_CREATED'
  }
}

function getPurchaseActivityTitle(
  purchase: Purchase,
) {
  switch (purchase.status) {
    case 'PENDING_PAYMENT':
      return 'Compra pendiente de pago'

    case 'PAYMENT_REPORTED':
      return 'Pago informado'

    case 'PAYMENT_OBSERVED':
      return 'Pago observado'

    case 'PAYMENT_VALIDATED':
      return 'Pago validado'

    case 'INVOICE_REQUESTED':
      return 'Factura solicitada'

    case 'INVOICE_AVAILABLE':
      return 'Factura disponible'

    case 'DELIVERY_SCHEDULED':
      return 'Entrega programada'

    case 'DELIVERED':
      return 'Entrega completada'

    case 'CANCELLED':
      return 'Compra cancelada'

    default:
      return 'Compra actualizada'
  }
}

function getPurchaseActivityDescription(
  purchase: Purchase,
) {
  switch (purchase.status) {
    case 'PENDING_PAYMENT':
      return `${purchase.assetName} está pendiente de pago.`

    case 'PAYMENT_REPORTED':
      return `El pago de ${purchase.assetName} espera validación de TI.`

    case 'PAYMENT_OBSERVED':
      return `TI registró una observación en el pago de ${purchase.assetName}.`

    case 'PAYMENT_VALIDATED':
      return `El pago de ${purchase.assetName} fue validado correctamente.`

    case 'INVOICE_REQUESTED':
      return `La factura de ${purchase.assetName} fue solicitada a Servicios Sociales.`

    case 'INVOICE_AVAILABLE':
      return `La factura de ${purchase.assetName} está disponible.`

    case 'DELIVERY_SCHEDULED':
      return `La entrega de ${purchase.assetName} fue programada.`

    case 'DELIVERED':
      return `La entrega de ${purchase.assetName} fue completada.`

    case 'CANCELLED':
      return `La compra de ${purchase.assetName} fue cancelada.`

    default:
      return `La compra de ${purchase.assetName} fue actualizada.`
  }
}

function getPurchaseActivityDate(
  purchase: Purchase,
) {
  switch (purchase.status) {
    case 'DELIVERED':
      return (
        purchase.completedAt ??
        purchase.deliveredAt ??
        purchase.updatedAt
      )

    case 'DELIVERY_SCHEDULED':
      return purchase.updatedAt

    case 'INVOICE_AVAILABLE':
      return (
        purchase.invoiceAvailableAt ??
        purchase.updatedAt
      )

    case 'INVOICE_REQUESTED':
      return (
        purchase.invoiceRequestedAt ??
        purchase.updatedAt
      )

    case 'PAYMENT_VALIDATED':
      return (
        purchase.paymentValidatedAt ??
        purchase.updatedAt
      )

    default:
      return (
        purchase.updatedAt ??
        purchase.createdAt
      )
  }
}

function createPurchaseActivity(
  purchase: Purchase,
): CollaboratorActivityItem {
  return {
    id:
      `PURCHASE-${purchase.id}-${purchase.status}`,

    type:
      getPurchaseActivityType(
        purchase.status,
      ),

    title:
      getPurchaseActivityTitle(
        purchase,
      ),

    description:
      getPurchaseActivityDescription(
        purchase,
      ),

    occurredAt:
      getPurchaseActivityDate(
        purchase,
      ),

    auctionId:
      purchase.auctionId,

    purchaseId:
      purchase.id,

    assetId:
      purchase.assetId,

    assetName:
      purchase.assetName,
  }
}

function createBidActivity(
  bid: AuctionBid,
  auction?: Auction,
): CollaboratorActivityItem {
  const isLeading =
    auction?.currentWinnerUserId ===
      bid.bidderUserId &&
    auction.status === 'ACTIVE'

  return {
    id: `BID-${bid.id}`,

    type: isLeading
      ? 'BID_LEADING'
      : 'BID_REGISTERED',

    title: isLeading
      ? 'Oferta liderando'
      : 'Oferta registrada',

    description: isLeading
      ? `Tu oferta lidera la subasta de ${
          auction?.assetName ??
          bid.auctionId
        }.`
      : `Registraste una oferta en la subasta ${
          auction?.assetName ??
          bid.auctionId
        }.`,

    occurredAt: bid.createdAt,

    auctionId: bid.auctionId,

    assetId:
      auction?.assetId,

    assetName:
      auction?.assetName,
  }
}

async function getCollaboratorBids(
  userId: string,
): Promise<AuctionBid[]> {
  const normalizedUserId =
    normalizeEmail(userId)

  const bidsQuery = query(
    collection(
      db,
      BIDS_COLLECTION,
    ),
    where(
      'bidderUserId',
      '==',
      normalizedUserId,
    ),
  )

  const snapshot =
    await getDocs(bidsQuery)

  return snapshot.docs.map(
    (documentSnapshot) =>
      documentSnapshot.data() as AuctionBid,
  )
}

function isPendingPurchase(
  purchase: Purchase,
) {
  return (
    purchase.status !== 'DELIVERED' &&
    purchase.status !== 'CANCELLED'
  )
}

function hasAvailableDocument(
  purchase: Purchase,
) {
  return (
    Boolean(purchase.invoiceId) &&
    (
      purchase.status ===
        'INVOICE_AVAILABLE' ||
      purchase.status ===
        'DELIVERY_SCHEDULED' ||
      purchase.status ===
        'DELIVERED'
    )
  )
}

export async function getCollaboratorDashboardData(
  userId: string,
): Promise<CollaboratorDashboardData> {
  await ensureFirebaseSession()

  const normalizedUserId =
    normalizeEmail(userId)

  if (!normalizedUserId) {
    throw new Error(
      'No se puede cargar el dashboard sin un usuario válido.',
    )
  }

const [
  allAuctions,
  collaboratorBids,
  collaboratorPurchases,
] = await Promise.all([
  synchronizeAuctionStatuses(),

  getCollaboratorBids(
    normalizedUserId,
  ),

  getCollaboratorPurchases(
    normalizedUserId,
  ),
])

const currentTime = Date.now()

const activeAuctions =
  allAuctions.filter((auction) => {
    const startTime =
      new Date(
        auction.startAt,
      ).getTime()

    const endTime =
      new Date(
        auction.endAt,
      ).getTime()

    return (
      auction.status === 'ACTIVE' &&
      currentTime >= startTime &&
      currentTime < endTime
    )
  })

  /*
   * Una participación representa una subasta
   * distinta, no la cantidad total de pujas.
   */
  const participatedAuctionIds =
    new Set(
      collaboratorBids.map(
        (bid) => bid.auctionId,
      ),
    )

const auctionsById =
  new Map(
    allAuctions.map(
      (auction) => [
        auction.id,
        auction,
      ],
    ),
  )


  const leadingAuctions =
    activeAuctions.filter(
      (auction) =>
        normalizeEmail(
          auction.currentWinnerUserId ??
            '',
        ) === normalizedUserId,
    ).length

  const pendingPurchases =
    collaboratorPurchases.filter(
      isPendingPurchase,
    ).length

  const completedPurchases =
    collaboratorPurchases.filter(
      (purchase) =>
        purchase.status === 'DELIVERED',
    ).length

  const availableDocuments =
    collaboratorPurchases.filter(
      hasAvailableDocument,
    ).length

  const scheduledDeliveries =
    collaboratorPurchases.filter(
      (purchase) =>
        purchase.status ===
          'DELIVERY_SCHEDULED',
    ).length

  const bidActivities =
    collaboratorBids.map(
      (bid) =>
        createBidActivity(
          bid,
          auctionsById.get(
            bid.auctionId,
          ),
        ),
    )

  const purchaseActivities =
    collaboratorPurchases.map(
      createPurchaseActivity,
    )

  const recentActivity = [
    ...bidActivities,
    ...purchaseActivities,
  ]
    .filter((activity) => {
      return !Number.isNaN(
        new Date(
          activity.occurredAt,
        ).getTime(),
      )
    })
    .sort(
      (
        firstActivity,
        secondActivity,
      ) =>
        new Date(
          secondActivity.occurredAt,
        ).getTime() -
        new Date(
          firstActivity.occurredAt,
        ).getTime(),
    )
    .slice(0, 5)

  return {
    activeAuctions:
      activeAuctions.length,

    participatedAuctions:
      participatedAuctionIds.size,

    leadingAuctions,

    pendingPurchases,

    completedPurchases,

    availableDocuments,

    scheduledDeliveries,

    recentActivity,

    lastUpdatedAt:
      new Date().toISOString(),
  }
}
