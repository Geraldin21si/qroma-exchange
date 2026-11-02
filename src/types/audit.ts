export type AuditAction =
  | 'AUCTION_CREATED'
  | 'AUCTION_PUBLISHED'
  | 'BID_ACCEPTED'
  | 'BID_REJECTED'
  | 'AUCTION_AWARDED'
  | 'AUCTION_DESERTED'
  | 'AUCTION_CANCELLED'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_VALIDATED'
  | 'DOCUMENT_REGISTERED'
  | 'DELIVERY_COMPLETED'

export interface AuditLog {
  id: string
  action: AuditAction

  entityType:
    | 'AUCTION'
    | 'BID'
    | 'ASSET'
    | 'PURCHASE'
    | 'PAYMENT'
    | 'DELIVERY'

  entityId: string
  auctionId?: string
  assetId?: string

  actorUserId: string
  actorDisplayName: string
  actorRole: string

  previousState?: Record<string, unknown>
  newState?: Record<string, unknown>

  description: string
  createdAt: string
}
