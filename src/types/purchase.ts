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

export type InvoiceDocumentType =
  | 'INVOICE'
  | 'RECEIPT'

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

  /*
   * Campos para almacenar el comprobante
   * directamente en Firebase Storage.
   */
  evidenceUrl?: string
  evidenceStoragePath?: string
  evidenceContentType?: string
  evidenceUploadedAt?: string
  evidenceUploadedByUserId?: string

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

  /*
   * Permite diferenciar una factura oficial
   * de una boleta oficial.
   */
  documentType?: InvoiceDocumentType

  requestedAt?: string
  requestedByUserId?: string

  invoiceNumber?: string
  issueDate?: string

  /*
   * Referencias opcionales para una futura
   * integración con SharePoint.
   */
  sharePointFileName?: string
  sharePointDocumentId?: string
  sharePointWebUrl?: string

  /*
   * PDF oficial almacenado directamente en
   * Firebase Storage y consumido por el portal
   * del colaborador.
   */
  documentUrl?: string

  documentStoragePath?: string

  documentFileName?: string

  documentContentType?: string

  documentUploadedAt?: string

  documentUploadedByUserId?: string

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

  extractionProvider?:
    | 'AI_BUILDER'
    | 'AZURE_DOCUMENT_INTELLIGENCE'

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

  recipientSignatureUrl?: string

  recipientSignatureStoragePath?: string

  recipientSignatureFileName?: string

  recipientSignatureContentType?: string

  recipientSignatureUploadedAt?: string

  recipientSignedAt?: string

  recipientSignedByUserId?: string

  recipientSignedByDisplayName?: string

  recipientAcceptedTerms?: boolean

  evidenceFileName?: string

  evidenceSharePointUrl?: string

  evidenceSharePointDocumentId?: string

  evidenceUrl?: string

  evidenceStoragePath?: string

  evidenceContentType?: string

  evidenceUploadedAt?: string

  evidenceUploadedByUserId?: string

  tiValidatedAt?: string

  tiValidatedByUserId?: string

  tiValidatedByDisplayName?: string

  tiSignatureUrl?: string

  tiSignatureStoragePath?: string

  tiSignatureFileName?: string

  tiSignatureContentType?: string

  tiSignatureUploadedAt?: string

  completionObservation?: string

  deliveredAt?: string

  deliveredByUserId?: string

  deliveredByDisplayName?: string

  purchaseReceiptDocumentId?: string

  deliveryActDocumentId?: string

  documentsGeneratedAt?: string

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

  evidenceUrl?: string

  evidenceStoragePath?: string

  evidenceContentType?: string

  evidenceUploadedAt?: string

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

export interface InvoiceDocumentUploadInput {
  invoiceId: string

  documentUrl: string

  documentStoragePath: string

  documentFileName: string

  documentContentType: string

  documentUploadedAt: string

  documentUploadedByUserId: string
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

  recipientSignatureUrl?: string

  recipientSignatureStoragePath?: string

  recipientSignatureFileName?: string

  recipientSignatureContentType?: string

  recipientSignatureUploadedAt?: string

  recipientAcceptedTerms?: boolean
}


export interface CompleteDeliveryInput {
  deliveryId: string

  evidenceFileName: string

  evidenceSharePointUrl?: string

  evidenceSharePointDocumentId?: string

  evidenceUrl?: string

  evidenceStoragePath?: string

  evidenceContentType?: string

  evidenceUploadedAt?: string

  completionObservation?: string

  tiSignatureUrl?: string

  tiSignatureStoragePath?: string

  tiSignatureFileName?: string

  tiSignatureContentType?: string

  tiSignatureUploadedAt?: string
}
