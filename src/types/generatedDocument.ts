export type GeneratedDocumentType =
  | 'QROMA_PURCHASE_RECEIPT'
  | 'DELIVERY_ACT'
  | 'OFFICIAL_INVOICE'
  | 'OFFICIAL_RECEIPT'

export type GeneratedDocumentStatus =
  | 'GENERATING'
  | 'AVAILABLE'
  | 'FAILED'

export type GeneratedDocumentCurrency =
  'PEN'

export type GeneratedDocumentContentType =
  'application/pdf'

export type GeneratedDocumentGenerator =
  'QROMA_EXCHANGE_SYSTEM'

export interface GeneratedDocument {
  id: string

  documentNumber: string

  documentType:
    GeneratedDocumentType

  status:
    GeneratedDocumentStatus

  purchaseId: string
  auctionId: string
  assetId: string
  paymentId: string

  invoiceId?: string
  deliveryId: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string
  buyerDocument?: string

  assetName: string
  assetCode?: string
  serialNumber?: string

  amount: number

  currency:
    GeneratedDocumentCurrency

  fileName?: string
  storagePath?: string
  downloadUrl?: string

  contentType?:
    GeneratedDocumentContentType

  fileSize?: number

  verificationCode?: string
  sha256?: string

  version: number

  generatedAt?: string

  generatedBy:
    GeneratedDocumentGenerator

  recipientSignedAt?: string

  recipientSignedByUserId?: string

  recipientSignedByDisplayName?: string

  recipientSignatureUrl?: string

  recipientSignatureStoragePath?: string

  recipientSignatureFileName?: string

  tiValidatedAt?: string

  tiValidatedByUserId?: string

  tiValidatedByDisplayName?: string

  tiSignatureUrl?: string

  tiSignatureStoragePath?: string

  tiSignatureFileName?: string

  failureReason?: string

  createdAt: string
  updatedAt: string
}

export interface GeneratedPurchaseDocumentGroup {
  purchaseId: string
  auctionId: string
  assetId: string

  assetName: string
  assetCode?: string
  serialNumber?: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  amount: number

  currency:
    GeneratedDocumentCurrency

  officialInvoice?: GeneratedDocument
  officialReceipt?: GeneratedDocument

  purchaseReceipt?: GeneratedDocument

  deliveryAct?: GeneratedDocument

  documents:
    GeneratedDocument[]

  latestDocumentAt?: string
}

export function isGeneratedDocumentAvailable(
  document: GeneratedDocument,
) {
  return (
    document.status ===
      'AVAILABLE' &&
    Boolean(
      document.downloadUrl,
    ) &&
    Boolean(
      document.storagePath,
    )
  )
}

export function isQromaGeneratedDocument(
  document: GeneratedDocument,
) {
  return (
    document.documentType ===
      'QROMA_PURCHASE_RECEIPT' ||
    document.documentType ===
      'DELIVERY_ACT'
  )
}

export function isOfficialGeneratedDocument(
  document: GeneratedDocument,
) {
  return (
    document.documentType ===
      'OFFICIAL_INVOICE' ||
    document.documentType ===
      'OFFICIAL_RECEIPT'
  )
}

export function getGeneratedDocumentLabel(
  documentType:
    GeneratedDocumentType,
) {
  switch (documentType) {
    case 'QROMA_PURCHASE_RECEIPT':
      return 'Comprobante Qroma Exchange'

    case 'DELIVERY_ACT':
      return 'Acta de entrega'

    case 'OFFICIAL_INVOICE':
      return 'Factura oficial'

    case 'OFFICIAL_RECEIPT':
      return 'Boleta oficial'
  }
}
