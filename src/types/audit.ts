export type AuditAction =
  | 'AUCTION_CREATED'
  | 'AUCTION_PUBLISHED'
  | 'BID_ACCEPTED'
  | 'BID_REJECTED'
  | 'AUCTION_AWARDED'
  | 'AUCTION_DESERTED'
  | 'AUCTION_CANCELLED'
  | 'PURCHASE_CREATED'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_VALIDATED'
  | 'PAYMENT_OBSERVED'
  | 'PAYMENT_REJECTED'
  | 'INVOICE_REQUESTED'
  | 'INVOICE_REGISTERED'
  | 'INVOICE_AVAILABLE'
  | 'DELIVERY_SCHEDULED'
  | 'DELIVERY_RECIPIENT_CONFIRMED'
  | 'DELIVERY_COMPLETED'
  | 'PURCHASE_COMPLETED'
  | 'NOTIFICATION_CREATED'
  | 'EMAIL_QUEUED'
  | 'EMAIL_SENT'
  | 'EMAIL_FAILED'

export interface AuditLog {
  id: string
  action: AuditAction

  entityType:
    | 'AUCTION'
    | 'BID'
    | 'ASSET'
    | 'PURCHASE'
    | 'PAYMENT'
    | 'INVOICE'
    | 'DELIVERY'
    | 'NOTIFICATION'
    | 'EMAIL'

  entityId: string

  auctionId?: string
  assetId?: string
  purchaseId?: string
  paymentId?: string
  invoiceId?: string
  deliveryId?: string

  actorUserId: string
  actorDisplayName: string
  actorRole: string

  previousState?: Record<string, unknown>
  newState?: Record<string, unknown>

  description: string
  createdAt: string
}
