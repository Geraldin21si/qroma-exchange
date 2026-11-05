export type AuctionStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'AWARDED'
  | 'DESERTED'
  | 'CANCELLED'

export type BidStatus =
  | 'LEADING'
  | 'OUTBID'
  | 'WINNING'
  | 'REJECTED'

export interface Auction {
  imageUrl?: string
imageStoragePath?: string
imageFileName?: string
imageContentType?: string
imageUploadedAt?: string
imageUploadedByUserId?: string

  id: string

  assetId: string
  assetName: string
  assetCode?: string
  assetImageUrl?: string

  status: AuctionStatus

  basePrice: number
  minimumIncrement: number
  currentAmount: number
  nextMinimumAmount: number

  startAt: string
  endAt: string

  bidCount: number

  currentWinnerUserId?: string
  currentWinnerAlias?: string
  currentLeadingBidId?: string


  winningBidId?: string
  winnerUserId?: string
  winningAmount?: number
  purchaseId?: string

  createdByUserId: string
  createdByDisplayName: string
  createdAt: string
  updatedAt: string

  closedAt?: string
  observations?: string
}

export interface AuctionBid {
  id: string

  auctionId: string
  assetId: string

  bidderUserId: string
  bidderDisplayName: string
  bidderEmail: string

  amount: number
  previousAmount: number
  minimumRequiredAmount: number

  status: BidStatus
  createdAt: string

  rejectionReason?: string
}

export interface CreateAuctionInput {
  assetId: string
  minimumIncrement: number
  startAt: string
  endAt: string
  observations?: string
}

export interface PlaceBidInput {
  auctionId: string
  amount: number
}

export interface PlaceBidResult {
  bidId: string
  auctionId: string
  acceptedAmount: number
  nextMinimumAmount: number
  isLeading: boolean
}

export interface AuctionResult {
  auctionId: string
  status: 'AWARDED' | 'DESERTED'
  winnerUserId?: string
  winningBidId?: string
  winningAmount?: number
  closedAt: string
}
