export type NotificationEventType =
  | 'PURCHASE_CREATED'
  | 'BID_OUTBID'
  | 'AUCTION_WON'
  | 'AUCTION_LOST'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_VALIDATED'
  | 'PAYMENT_OBSERVED'
  | 'INVOICE_REQUESTED'
  | 'INVOICE_AVAILABLE'
  | 'DELIVERY_SCHEDULED'
  | 'DELIVERY_COMPLETED'
  | 'PURCHASE_COMPLETED'
  | 'AUCTION_AVAILABLE'

export type NotificationRecipientType =
  | 'COLLABORATOR'
  | 'IT'
  | 'ACCOUNTING'
  | 'SOCIAL_SERVICES'

export type EmailOutboxStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SENT'
  | 'FAILED'
  | 'CANCELLED'

export interface AppNotification {
  id: string

  eventType: NotificationEventType
  recipientType: NotificationRecipientType

  recipientUserId?: string
  recipientEmail: string
  recipientDisplayName?: string

  title: string
  message: string

  relatedEntityType:
    | 'AUCTION'
    | 'PURCHASE'
    | 'PAYMENT'
    | 'INVOICE'
    | 'DELIVERY'

  relatedEntityId: string

  auctionId?: string
  purchaseId?: string
  paymentId?: string
  invoiceId?: string
  deliveryId?: string

  isRead: boolean
  readAt?: string

  createdAt: string
}

export interface EmailOutboxItem {
  id: string

  deduplicationKey: string
  eventType: NotificationEventType
  recipientType: NotificationRecipientType

  to: string
  recipientDisplayName?: string

  subject: string
  htmlBody: string
  textBody: string

  relatedEntityType:
    | 'AUCTION'
    | 'PURCHASE'
    | 'PAYMENT'
    | 'INVOICE'
    | 'DELIVERY'

  relatedEntityId: string

  auctionId?: string
  purchaseId?: string
  paymentId?: string
  invoiceId?: string
  deliveryId?: string

  status: EmailOutboxStatus

  attemptCount: number
  maxAttempts: number

  createdAt: string
  updatedAt: string

  sentAt?: string
  lastAttemptAt?: string
  lastError?: string

  providerMessageId?: string
}
