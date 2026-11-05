export type PurchaseStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_OBSERVED'
  | 'PAYMENT_VALIDATED'
  | 'INVOICE_REQUESTED'
  | 'INVOICE_AVAILABLE'
  | 'DELIVERY_SCHEDULED'
  | 'DELIVERED'
  | 'CANCELLED'

export type PaymentStatus =
  | 'PENDING'
  | 'REPORTED'
  | 'OBSERVED'
  | 'VALIDATED'
  | 'REJECTED'

export type InvoiceStatus =
  | 'PENDING_REQUEST'
  | 'REQUESTED'
  | 'ISSUED'
  | 'AVAILABLE'
  | 'OBSERVED'

export type DeliveryStatus =
  | 'PENDING'
  | 'SCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED'

export interface Purchase {
  id: string

  auctionId: string
  assetId: string
  winningBidId: string

  assetName: string
  assetCode?: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  amount: number
  currency: 'PEN'

  status: PurchaseStatus

  paymentId?: string
  invoiceId?: string
  deliveryId?: string

  createdAt: string
  updatedAt: string

  paymentDueAt: string

  paymentValidatedAt?: string
  invoiceRequestedAt?: string
  invoiceAvailableAt?: string
  deliveredAt?: string
  completedAt?: string

  observations?: string
}

export interface Payment {
  id: string

  purchaseId: string
  auctionId: string
  assetId: string

  payerUserId: string
  payerDisplayName: string
  payerEmail: string

  expectedAmount: number
  reportedAmount: number
  currency: 'PEN'

  status: PaymentStatus

  operationNumber: string
  financialEntity?: string
  paymentDate: string

  evidenceFileName?: string
  evidenceSharePointUrl?: string
  evidenceSharePointDocumentId?: string

  reportedAt: string
  reportedByUserId: string

  reviewedAt?: string
  reviewedByUserId?: string
  reviewedByDisplayName?: string

  observation?: string

  createdAt: string
  updatedAt: string
}

export interface Invoice {
  id: string

  purchaseId: string
  auctionId: string
  assetId: string
  paymentId: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  amount: number
  currency: 'PEN'

  status: InvoiceStatus

  requestedAt?: string
  requestedByUserId?: string

  invoiceNumber?: string
  issueDate?: string

  sharePointFileName?: string
  sharePointDocumentId?: string
  sharePointWebUrl?: string

  issuedAt?: string
  registeredAt?: string
  registeredByUserId?: string

  observation?: string

  /*
   * Campos preparados para una futura extracción
   * automática mediante AI Builder o Azure AI
   * Document Intelligence.
   */
  extractionStatus?:
    | 'PENDING'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'REQUIRES_REVIEW'
    | 'FAILED'

  extractedInvoiceNumber?: string
  extractedIssueDate?: string
  extractedTotalAmount?: number
  extractionConfidence?: number
  extractionProvider?: 'AI_BUILDER'
  extractedAt?: string
  extractionError?: string

  manuallyConfirmedByUserId?: string
  manuallyConfirmedAt?: string

  createdAt: string
  updatedAt: string
}

export interface Delivery {
  id: string

  purchaseId: string
  auctionId: string
  assetId: string
  invoiceId: string

  assetName: string
  assetCode?: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  status: DeliveryStatus

  scheduledAt: string
  deliveryLocation: string
  deliveryInstructions?: string

  scheduledByUserId: string
  scheduledByDisplayName: string

  recipientName?: string
  recipientDocument?: string

  recipientConfirmation?: boolean
  recipientConfirmedAt?: string
  recipientConfirmedByUserId?: string
  recipientConfirmedByDisplayName?: string
  recipientObservation?: string

  evidenceFileName?: string
  evidenceSharePointUrl?: string
  evidenceSharePointDocumentId?: string

  tiValidatedAt?: string
  tiValidatedByUserId?: string
  tiValidatedByDisplayName?: string

  completionObservation?: string

  deliveredAt?: string
  deliveredByUserId?: string
  deliveredByDisplayName?: string

  createdAt: string
  updatedAt: string
}

export interface ReportPaymentInput {
  purchaseId: string

  reportedAmount: number
  operationNumber: string
  financialEntity?: string
  paymentDate: string

  evidenceFileName?: string
  observations?: string
}

export interface ReviewPaymentInput {
  paymentId: string
  approved: boolean
  observation?: string
}

export interface RegisterInvoiceInput {
  purchaseId: string

  invoiceNumber: string
  issueDate: string

  sharePointFileName: string
  sharePointDocumentId?: string
  sharePointWebUrl?: string

  observation?: string
}

export interface ScheduleDeliveryInput {
  purchaseId: string
  scheduledAt: string
  deliveryLocation: string
  deliveryInstructions?: string
}

export interface ConfirmRecipientReceiptInput {
  deliveryId: string

  recipientName: string
  recipientDocument: string
  recipientConfirmation: boolean
  recipientObservation?: string
}

export interface CompleteDeliveryInput {
  deliveryId: string

  evidenceFileName: string
  evidenceSharePointUrl?: string
  evidenceSharePointDocumentId?: string

  completionObservation?: string
}
