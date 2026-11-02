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
import type {
  Auction,
  AuctionBid,
} from '../types/auction'
import { getAuctions } from './auctionService'

const BIDS_COLLECTION = 'bids'

export interface CollaboratorBidHistoryItem {
  bid: AuctionBid
  auction: Auction | null
  isLeading: boolean
  isWinning: boolean
  isOutbid: boolean
}

export async function getCollaboratorBidHistory(
  userId: string,
): Promise<CollaboratorBidHistoryItem[]> {
  await ensureFirebaseSession()

  const bidsQuery = query(
    collection(db, BIDS_COLLECTION),
    where('bidderUserId', '==', userId),
  )

  const [bidsSnapshot, auctions] =
    await Promise.all([
      getDocs(bidsQuery),
      getAuctions(),
    ])

  const auctionById = new Map(
    auctions.map((auction) => [
      auction.id,
      auction,
    ]),
  )

  return bidsSnapshot.docs
    .map((documentSnapshot) => {
      const bid =
        documentSnapshot.data() as AuctionBid

      const auction =
        auctionById.get(bid.auctionId) ?? null

      const isLeading =
        auction?.currentLeadingBidId === bid.id &&
        auction.status === 'ACTIVE'

      const isWinning =
        auction?.winningBidId === bid.id ||
        bid.status === 'WINNING'

      const isOutbid =
        bid.status === 'OUTBID' ||
        Boolean(
          auction?.currentLeadingBidId &&
            auction.currentLeadingBidId !==
              bid.id &&
            !isWinning,
        )

      return {
        bid,
        auction,
        isLeading,
        isWinning,
        isOutbid,
      }
    })
    .sort(
      (firstItem, secondItem) =>
        new Date(
          secondItem.bid.createdAt,
        ).getTime() -
        new Date(
          firstItem.bid.createdAt,
        ).getTime(),
    )
}
