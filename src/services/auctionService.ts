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
import type {
  Auction,
  AuctionBid,
  CreateAuctionInput,
  PlaceBidInput,
  PlaceBidResult,
} from '../types/auction'
import type { AuthSession } from '../types/auth'
import type { InventoryAsset } from '../types/inventory'

const AUCTIONS_COLLECTION = 'auctions'
const BIDS_COLLECTION = 'bids'
const INVENTORY_COLLECTION = 'inventoryAssets'
const AUDIT_COLLECTION = 'auditLogs'

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${crypto
    .randomUUID()
    .slice(0, 8)
    .toUpperCase()}`
}

function normalizeMoney(value: number) {
  return Math.round(value * 100) / 100
}

function validatePositiveMoney(
  value: number,
  fieldName: string,
) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `${fieldName} debe ser mayor que cero.`,
    )
  }
}

function validateAuctionDates(
  startAt: string,
  endAt: string,
) {
  const startTime = new Date(startAt).getTime()
  const endTime = new Date(endAt).getTime()

  if (
    Number.isNaN(startTime) ||
    Number.isNaN(endTime)
  ) {
    throw new Error(
      'Las fechas de la subasta no son válidas.',
    )
  }

  if (endTime <= startTime) {
    throw new Error(
      'La fecha de cierre debe ser posterior al inicio.',
    )
  }
}

export async function createAuction(
  input: CreateAuctionInput,
  session: AuthSession,
): Promise<Auction> {
  await ensureFirebaseSession()

  if (session.role !== 'IT') {
    throw new Error(
      'Solo el área de TI puede crear subastas.',
    )
  }

  validatePositiveMoney(
    input.minimumIncrement,
    'El incremento mínimo',
  )

  validateAuctionDates(
    input.startAt,
    input.endAt,
  )

  const auctionId = createId('SUB')
  const auditId = createId('AUD')
  const now = new Date().toISOString()

  const auctionReference = doc(
    db,
    AUCTIONS_COLLECTION,
    auctionId,
  )

  const assetReference = doc(
    db,
    INVENTORY_COLLECTION,
    input.assetId,
  )

  const auditReference = doc(
    db,
    AUDIT_COLLECTION,
    auditId,
  )

  return runTransaction(db, async (transaction) => {
    const assetSnapshot = await transaction.get(
      assetReference,
    )

    if (!assetSnapshot.exists()) {
      throw new Error(
        'El activo seleccionado no existe.',
      )
    }

    const asset =
      assetSnapshot.data() as InventoryAsset

    if (
      asset.auctionEligibility !== 'ELIGIBLE'
    ) {
      throw new Error(
        asset.eligibilityReason ??
          'El activo no es apto para una subasta.',
      )
    }

    if (asset.assetSituation !== 'AVAILABLE') {
      throw new Error(
        'El activo ya no se encuentra disponible.',
      )
    }

    const assetBasePrice =
      asset.qromaProposedValue

    if (
      assetBasePrice === undefined ||
      !Number.isFinite(assetBasePrice) ||
      assetBasePrice <= 0
    ) {
      throw new Error(
        'El activo no cuenta con un valor propuesto por Qroma válido.',
      )
    }

    const startTime = new Date(
      input.startAt,
    ).getTime()

    const status =
      startTime <= Date.now()
        ? 'ACTIVE'
        : 'SCHEDULED'

    const basePrice = normalizeMoney(
      assetBasePrice,
    )

    const minimumIncrement = normalizeMoney(
      input.minimumIncrement,
    )

    const auction: Auction = {
      id: auctionId,
      assetId: asset.id,
      assetName: asset.equipmentName,
      assetCode: asset.assetCode,
      status,
      basePrice,
      minimumIncrement,
      currentAmount: basePrice,
      nextMinimumAmount: normalizeMoney(
        basePrice + minimumIncrement,
      ),
      startAt: input.startAt,
      endAt: input.endAt,
      bidCount: 0,
      createdByUserId: session.email,
      createdByDisplayName:
        session.displayName,
      createdAt: now,
      updatedAt: now,
      observations:
        input.observations?.trim() || undefined,
    }

    const auditLog: AuditLog = {
      id: auditId,
      action: 'AUCTION_CREATED',
      entityType: 'AUCTION',
      entityId: auctionId,
      auctionId,
      assetId: asset.id,
      actorUserId: session.email,
      actorDisplayName:
        session.displayName,
      actorRole: session.role,
      newState: {
        status,
        basePrice,
        minimumIncrement,
        startAt: input.startAt,
        endAt: input.endAt,
      },
      description:
        `Subasta ${auctionId} creada para el activo ${asset.id}.`,
      createdAt: now,
    }

    transaction.set(
      auctionReference,
      auction,
    )

    transaction.update(assetReference, {
      assetSituation: 'IN_AUCTION',
      auctionEligibility: 'NOT_ELIGIBLE',
      eligibilityReason:
        'El activo ya se encuentra en una subasta',
      currentAuctionId: auctionId,
      updatedAt: now,
    })

    transaction.set(
      auditReference,
      auditLog,
    )

    return auction
  })
}

export async function getAuctions(): Promise<
  Auction[]
> {
  await ensureFirebaseSession()

  const snapshot = await getDocs(
    collection(db, AUCTIONS_COLLECTION),
  )

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as Auction
    })
    .sort(
      (firstAuction, secondAuction) =>
        new Date(
          secondAuction.createdAt,
        ).getTime() -
        new Date(
          firstAuction.createdAt,
        ).getTime(),
    )
}

export async function synchronizeAuctionStatuses():
  Promise<Auction[]> {
  await ensureFirebaseSession()

  const auctions = await getAuctions()
  const currentTime = Date.now()

  const synchronizationTasks = auctions.map(
    async (auction) => {
      const startTime = new Date(
        auction.startAt,
      ).getTime()

      const endTime = new Date(
        auction.endAt,
      ).getTime()

      const shouldActivate =
        auction.status === 'SCHEDULED' &&
        currentTime >= startTime &&
        currentTime < endTime

      if (!shouldActivate) {
        return auction
      }

      const updatedAt =
        new Date().toISOString()

      await updateDoc(
        doc(
          db,
          AUCTIONS_COLLECTION,
          auction.id,
        ),
        {
          status: 'ACTIVE',
          updatedAt,
        },
      )

      return {
        ...auction,
        status: 'ACTIVE',
        updatedAt,
      } as Auction
    },
  )

  const synchronizedAuctions =
    await Promise.all(synchronizationTasks)

  return synchronizedAuctions.sort(
    (firstAuction, secondAuction) =>
      new Date(
        secondAuction.createdAt,
      ).getTime() -
      new Date(
        firstAuction.createdAt,
      ).getTime(),
  )
}

export async function getActiveAuctions(): Promise<
  Auction[]
> {
  const auctions =
    await synchronizeAuctionStatuses()

  const currentTime = Date.now()

  return auctions.filter((auction) => {
    const startTime = new Date(
      auction.startAt,
    ).getTime()

    const endTime = new Date(
      auction.endAt,
    ).getTime()

    return (
      auction.status === 'ACTIVE' &&
      currentTime >= startTime &&
      currentTime < endTime
    )
  })
}

export async function getAuctionById(
  auctionId: string,
): Promise<Auction | null> {
  await ensureFirebaseSession()

  const reference = doc(
    db,
    AUCTIONS_COLLECTION,
    auctionId,
  )

  const snapshot = await getDoc(reference)

  if (!snapshot.exists()) {
    return null
  }

  const auction =
    snapshot.data() as Auction

  const currentTime = Date.now()
  const startTime = new Date(
    auction.startAt,
  ).getTime()
  const endTime = new Date(
    auction.endAt,
  ).getTime()

  if (
    auction.status === 'SCHEDULED' &&
    currentTime >= startTime &&
    currentTime < endTime
  ) {
    const updatedAt =
      new Date().toISOString()

    await updateDoc(reference, {
      status: 'ACTIVE',
      updatedAt,
    })

    return {
      ...auction,
      status: 'ACTIVE',
      updatedAt,
    }
  }

  return auction
}

export async function getAuctionBids(
  auctionId: string,
): Promise<AuctionBid[]> {
  await ensureFirebaseSession()

  const bidsQuery = query(
    collection(db, BIDS_COLLECTION),
    where('auctionId', '==', auctionId),
  )

  const snapshot = await getDocs(bidsQuery)

  return snapshot.docs
    .map((documentSnapshot) => {
      return documentSnapshot.data() as AuctionBid
    })
    .sort(
      (firstBid, secondBid) =>
        secondBid.amount - firstBid.amount ||
        new Date(firstBid.createdAt).getTime() -
          new Date(secondBid.createdAt).getTime(),
    )
}

export async function placeBid(
  input: PlaceBidInput,
  session: AuthSession,
): Promise<PlaceBidResult> {
  await ensureFirebaseSession()

  if (session.role !== 'COLLABORATOR') {
    throw new Error(
      'Solo los colaboradores pueden registrar ofertas.',
    )
  }

  validatePositiveMoney(
    input.amount,
    'La oferta',
  )

  const bidId = createId('OFR')
  const auditId = createId('AUD')
  const now = new Date().toISOString()

  const auctionReference = doc(
    db,
    AUCTIONS_COLLECTION,
    input.auctionId,
  )

  const bidReference = doc(
    db,
    BIDS_COLLECTION,
    bidId,
  )

  const auditReference = doc(
    db,
    AUDIT_COLLECTION,
    auditId,
  )

  return runTransaction(db, async (transaction) => {
    const auctionSnapshot = await transaction.get(
      auctionReference,
    )

    if (!auctionSnapshot.exists()) {
      throw new Error(
        'La subasta seleccionada no existe.',
      )
    }

    const auction =
      auctionSnapshot.data() as Auction

    if (auction.status !== 'ACTIVE') {
      throw new Error(
        'La subasta no está activa.',
      )
    }

    const currentTime = Date.now()

    const startTime = new Date(
      auction.startAt,
    ).getTime()

    const endTime = new Date(
      auction.endAt,
    ).getTime()

    if (currentTime < startTime) {
      throw new Error(
        'La subasta todavía no ha comenzado.',
      )
    }

    if (currentTime >= endTime) {
      throw new Error(
        'El plazo de la subasta ha finalizado.',
      )
    }

    if (
      auction.currentWinnerUserId ===
      session.email
    ) {
      throw new Error(
        'Tu oferta ya está liderando esta subasta.',
      )
    }

    const minimumRequiredAmount =
      normalizeMoney(
        auction.nextMinimumAmount,
      )

    const offeredAmount = normalizeMoney(
      input.amount,
    )

    if (
      offeredAmount < minimumRequiredAmount
    ) {
      throw new Error(
        `La oferta mínima requerida es S/ ${minimumRequiredAmount.toFixed(
          2,
        )}.`,
      )
    }

    let previousBidReference:
      | ReturnType<typeof doc>
      | null = null

    let previousBidExists = false

    if (auction.currentLeadingBidId) {
      previousBidReference = doc(
        db,
        BIDS_COLLECTION,
        auction.currentLeadingBidId,
      )

      const previousBidSnapshot =
        await transaction.get(
          previousBidReference,
        )

      previousBidExists =
        previousBidSnapshot.exists()
    }

    if (
      previousBidReference &&
      previousBidExists
    ) {
      transaction.update(
        previousBidReference,
        {
          status: 'OUTBID',
        },
      )
    }

    const bid: AuctionBid = {
      id: bidId,
      auctionId: auction.id,
      assetId: auction.assetId,
      bidderUserId: session.email,
      bidderDisplayName:
        session.displayName,
      bidderEmail: session.email,
      amount: offeredAmount,
      previousAmount:
        auction.currentAmount,
      minimumRequiredAmount,
      status: 'LEADING',
      createdAt: now,
    }

    const nextMinimumAmount =
      normalizeMoney(
        offeredAmount +
          auction.minimumIncrement,
      )

    transaction.set(
      bidReference,
      bid,
    )

    transaction.update(
      auctionReference,
      {
        currentAmount: offeredAmount,
        nextMinimumAmount,
        bidCount: auction.bidCount + 1,
        currentWinnerUserId:
          session.email,
        currentWinnerAlias:
          session.displayName,
        currentLeadingBidId: bidId,
        updatedAt: now,
      },
    )

    const auditLog: AuditLog = {
      id: auditId,
      action: 'BID_ACCEPTED',
      entityType: 'BID',
      entityId: bidId,
      auctionId: auction.id,
      assetId: auction.assetId,
      actorUserId: session.email,
      actorDisplayName:
        session.displayName,
      actorRole: session.role,
      previousState: {
        currentAmount:
          auction.currentAmount,
        currentWinnerUserId:
          auction.currentWinnerUserId,
      },
      newState: {
        currentAmount: offeredAmount,
        currentWinnerUserId:
          session.email,
      },
      description:
        `Oferta ${bidId} aceptada por S/ ${offeredAmount.toFixed(
          2,
        )}.`,
      createdAt: now,
    }

    transaction.set(
      auditReference,
      auditLog,
    )

    return {
      bidId,
      auctionId: auction.id,
      acceptedAmount: offeredAmount,
      nextMinimumAmount,
      isLeading: true,
    }
  })
}

export async function closeAuction(
  auctionId: string,
  session: AuthSession,
): Promise<Auction> {
  await ensureFirebaseSession()

  if (session.role !== 'IT') {
    throw new Error(
      'Solo TI puede ejecutar el cierre de una subasta en DEV.',
    )
  }

  const auctionReference = doc(
    db,
    AUCTIONS_COLLECTION,
    auctionId,
  )

  const auditId = createId('AUD')

  const auditReference = doc(
    db,
    AUDIT_COLLECTION,
    auditId,
  )

  return runTransaction(db, async (transaction) => {
    const auctionSnapshot = await transaction.get(
      auctionReference,
    )

    if (!auctionSnapshot.exists()) {
      throw new Error(
        'La subasta no existe.',
      )
    }

    const auction =
      auctionSnapshot.data() as Auction

    if (
      auction.status === 'AWARDED' ||
      auction.status === 'DESERTED'
    ) {
      return auction
    }

    if (
      auction.status !== 'ACTIVE' &&
      auction.status !== 'SCHEDULED'
    ) {
      throw new Error(
        'La subasta no puede cerrarse en su estado actual.',
      )
    }

    if (
      Date.now() <
      new Date(auction.endAt).getTime()
    ) {
      throw new Error(
        'La subasta todavía no ha llegado a su fecha de cierre.',
      )
    }

    const assetReference = doc(
      db,
      INVENTORY_COLLECTION,
      auction.assetId,
    )

    const hasWinningBid =
      auction.bidCount > 0 &&
      Boolean(auction.currentLeadingBidId) &&
      Boolean(auction.currentWinnerUserId)

    let winningBidReference:
      | ReturnType<typeof doc>
      | null = null

    let winningBidExists = false

    if (
      hasWinningBid &&
      auction.currentLeadingBidId
    ) {
      winningBidReference = doc(
        db,
        BIDS_COLLECTION,
        auction.currentLeadingBidId,
      )

      const winningBidSnapshot =
        await transaction.get(
          winningBidReference,
        )

      winningBidExists =
        winningBidSnapshot.exists()

      if (!winningBidExists) {
        throw new Error(
          'La oferta líder no existe y la subasta requiere revisión.',
        )
      }
    }

    const now = new Date().toISOString()

    if (
      !hasWinningBid ||
      !auction.currentLeadingBidId ||
      !auction.currentWinnerUserId
    ) {
      const desertedAuction: Auction = {
        ...auction,
        status: 'DESERTED',
        closedAt: now,
        updatedAt: now,
      }

      transaction.update(
        auctionReference,
        {
          status: 'DESERTED',
          closedAt: now,
          updatedAt: now,
        },
      )

      transaction.update(
        assetReference,
        {
          assetSituation: 'AVAILABLE',
          auctionEligibility: 'ELIGIBLE',
          eligibilityReason: null,
          currentAuctionId: null,
          updatedAt: now,
        },
      )

      const auditLog: AuditLog = {
        id: auditId,
        action: 'AUCTION_DESERTED',
        entityType: 'AUCTION',
        entityId: auction.id,
        auctionId: auction.id,
        assetId: auction.assetId,
        actorUserId: session.email,
        actorDisplayName:
          session.displayName,
        actorRole: session.role,
        previousState: {
          status: auction.status,
        },
        newState: {
          status: 'DESERTED',
        },
        description:
          `La subasta ${auction.id} terminó sin ofertas.`,
        createdAt: now,
      }

      transaction.set(
        auditReference,
        auditLog,
      )

      return desertedAuction
    }

    if (
      winningBidReference &&
      winningBidExists
    ) {
      transaction.update(
        winningBidReference,
        {
          status: 'WINNING',
        },
      )
    }

    const awardedAuction: Auction = {
      ...auction,
      status: 'AWARDED',
      winningBidId:
        auction.currentLeadingBidId,
      winnerUserId:
        auction.currentWinnerUserId,
      winningAmount:
        auction.currentAmount,
      closedAt: now,
      updatedAt: now,
    }

    transaction.update(
      auctionReference,
      {
        status: 'AWARDED',
        winningBidId:
          auction.currentLeadingBidId,
        winnerUserId:
          auction.currentWinnerUserId,
        winningAmount:
          auction.currentAmount,
        closedAt: now,
        updatedAt: now,
      },
    )

    transaction.update(
      assetReference,
      {
        assetSituation: 'RESERVED',
        auctionEligibility:
          'NOT_ELIGIBLE',
        eligibilityReason:
          'El activo fue adjudicado y está reservado',
        updatedAt: now,
      },
    )

    const auditLog: AuditLog = {
      id: auditId,
      action: 'AUCTION_AWARDED',
      entityType: 'AUCTION',
      entityId: auction.id,
      auctionId: auction.id,
      assetId: auction.assetId,
      actorUserId: session.email,
      actorDisplayName:
        session.displayName,
      actorRole: session.role,
      previousState: {
        status: auction.status,
      },
      newState: {
        status: 'AWARDED',
        winnerUserId:
          auction.currentWinnerUserId,
        winningBidId:
          auction.currentLeadingBidId,
        winningAmount:
          auction.currentAmount,
      },
      description:
        `La subasta ${auction.id} fue adjudicada automáticamente al mayor postor por S/ ${auction.currentAmount.toFixed(
          2,
        )}.`,
      createdAt: now,
    }

    transaction.set(
      auditReference,
      auditLog,
    )

    return awardedAuction
  })
}
