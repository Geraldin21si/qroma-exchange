import {
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore'
import {
  getBlob,
  ref,
} from 'firebase/storage'
import {
  db,
  ensureFirebaseSession,
  storage,
} from '../config/firebase'
import type {
  GeneratedDocument,
  GeneratedDocumentType,
} from '../types/generatedDocument'
import type {
  Invoice,
  Purchase,
} from '../types/purchase'

const INVOICES_COLLECTION =
  'invoices'

const PURCHASES_COLLECTION =
  'purchases'

const GENERATED_DOCUMENTS_COLLECTION =
  'generatedDocuments'

const MAXIMUM_DOCUMENT_SIZE =
  15 * 1024 * 1024

export type CollaboratorDocumentType =
  | 'OFFICIAL_INVOICE'
  | 'OFFICIAL_RECEIPT'
  | 'QROMA_PURCHASE_RECEIPT'
  | 'DELIVERY_ACT'

export type CollaboratorDocumentStatus =
  | Invoice['status']
  | 'GENERATING'
  | 'AVAILABLE'
  | 'FAILED'

interface InvoiceWithStorageDocument
  extends Invoice {
  documentType?:
    | 'INVOICE'
    | 'RECEIPT'

  documentUrl?: string
  documentStoragePath?: string
  documentFileName?: string
  documentContentType?: string
  documentUploadedAt?: string
  documentUploadedByUserId?: string
}

export interface CollaboratorDocument {
  id: string

  documentType:
    CollaboratorDocumentType

  status:
    CollaboratorDocumentStatus

  purchaseId: string
  auctionId: string
  assetId: string
  paymentId: string
  invoiceId?: string
  deliveryId?: string

  assetName: string
  assetCode?: string
  serialNumber?: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  amount: number
  currency: 'PEN'

  documentNumber?: string
  issueDate?: string

  fileName?: string
  documentUrl?: string
  documentStoragePath?: string
  documentContentType?: string
  documentId?: string

  verificationCode?: string
  sha256?: string
  version?: number
  generatedBy?: string

  recipientSignedAt?: string
  recipientSignedByUserId?: string
  recipientSignedByDisplayName?: string
  recipientSignatureUrl?: string

  tiValidatedAt?: string
  tiValidatedByUserId?: string
  tiValidatedByDisplayName?: string
  tiSignatureUrl?: string

  requestedAt?: string
  availableAt?: string
  registeredAt?: string
  registeredByUserId?: string

  observation?: string
  failureReason?: string

  createdAt: string
  updatedAt: string
}

export interface CollaboratorPurchaseDocumentGroup {
  purchaseId: string
  auctionId: string
  assetId: string

  assetName: string
  assetCode?: string

  buyerUserId: string
  buyerDisplayName: string
  buyerEmail: string

  amount: number
  currency: 'PEN'

  latestDocumentAt: string

  officialDocuments:
    CollaboratorDocument[]

  qromaDocuments:
    CollaboratorDocument[]

  deliveryDocuments:
    CollaboratorDocument[]

  documents:
    CollaboratorDocument[]
}

function normalizeEmail(
  value: string,
) {
  return value
    .trim()
    .toLowerCase()
}

function normalizeOptionalText(
  value?: string,
) {
  const normalizedValue =
    value?.trim()

  return normalizedValue ||
    undefined
}

function isValidDocumentUrl(
  value?: string,
) {
  if (!value?.trim()) {
    return false
  }

  try {
    const url =
      new URL(value.trim())

    return (
      url.protocol === 'https:' ||
      url.protocol === 'http:'
    )
  } catch {
    return false
  }
}

function getTimestamp(
  value?: string,
) {
  if (!value) {
    return 0
  }

  const timestamp =
    new Date(value).getTime()

  return Number.isNaN(timestamp)
    ? 0
    : timestamp
}

function compareDocuments(
  firstDocument:
    CollaboratorDocument,
  secondDocument:
    CollaboratorDocument,
) {
  const firstDate =
    getTimestamp(
      getDocumentDisplayDate(
        firstDocument,
      ),
    )

  const secondDate =
    getTimestamp(
      getDocumentDisplayDate(
        secondDocument,
      ),
    )

  return secondDate - firstDate
}

function getOfficialDocumentType(
  invoice:
    InvoiceWithStorageDocument,
): CollaboratorDocumentType {
  return invoice.documentType ===
    'RECEIPT'
    ? 'OFFICIAL_RECEIPT'
    : 'OFFICIAL_INVOICE'
}

function mapGeneratedDocumentType(
  documentType:
    GeneratedDocumentType,
): CollaboratorDocumentType {
  switch (documentType) {
    case 'QROMA_PURCHASE_RECEIPT':
      return 'QROMA_PURCHASE_RECEIPT'

    case 'DELIVERY_ACT':
      return 'DELIVERY_ACT'

    case 'OFFICIAL_RECEIPT':
      return 'OFFICIAL_RECEIPT'

    case 'OFFICIAL_INVOICE':
    default:
      return 'OFFICIAL_INVOICE'
  }
}

function mapOfficialDocument(
  invoice:
    InvoiceWithStorageDocument,
  purchase?: Purchase,
): CollaboratorDocument {
  const possibleDocumentUrl =
    normalizeOptionalText(
      invoice.documentUrl,
    )

  const documentUrl =
    isValidDocumentUrl(
      possibleDocumentUrl,
    )
      ? possibleDocumentUrl
      : undefined

  return {
    id: invoice.id,

    documentType:
      getOfficialDocumentType(
        invoice,
      ),

    status: invoice.status,

    purchaseId:
      invoice.purchaseId,

    auctionId:
      invoice.auctionId,

    assetId:
      invoice.assetId,

    paymentId:
      invoice.paymentId,

    invoiceId:
      invoice.id,

    assetName:
      purchase?.assetName ??
      'Activo asociado',

    assetCode:
      purchase?.assetCode,

    buyerUserId:
      normalizeEmail(
        invoice.buyerUserId,
      ),

    buyerDisplayName:
      invoice.buyerDisplayName,

    buyerEmail:
      normalizeEmail(
        invoice.buyerEmail,
      ),

    amount:
      invoice.amount,

    currency:
      invoice.currency,

    documentNumber:
      normalizeOptionalText(
        invoice.invoiceNumber,
      ),

    issueDate:
      normalizeOptionalText(
        invoice.issueDate,
      ),

    fileName:
      normalizeOptionalText(
        invoice.documentFileName ??
          invoice.sharePointFileName,
      ),

    documentUrl,

    documentStoragePath:
      normalizeOptionalText(
        invoice.documentStoragePath,
      ),

    documentContentType:
      normalizeOptionalText(
        invoice.documentContentType,
      ),

    documentId:
      normalizeOptionalText(
        invoice.sharePointDocumentId,
      ),

    requestedAt:
      invoice.requestedAt,

    availableAt:
      invoice.documentUploadedAt ??
      invoice.issuedAt ??
      invoice.registeredAt,

    registeredAt:
      invoice.registeredAt,

    registeredByUserId:
      invoice.registeredByUserId,

    observation:
      normalizeOptionalText(
        invoice.observation,
      ),

    createdAt:
      invoice.createdAt,

    updatedAt:
      invoice.updatedAt,
  }
}

function mapGeneratedDocument(
  generatedDocument:
    GeneratedDocument,
  purchase?: Purchase,
): CollaboratorDocument {
  const possibleDocumentUrl =
    normalizeOptionalText(
      generatedDocument.downloadUrl,
    )

  const documentUrl =
    isValidDocumentUrl(
      possibleDocumentUrl,
    )
      ? possibleDocumentUrl
      : undefined

  return {
    id:
      generatedDocument.id,

    documentType:
      mapGeneratedDocumentType(
        generatedDocument.documentType,
      ),

    status:
      generatedDocument.status,

    purchaseId:
      generatedDocument.purchaseId,

    auctionId:
      generatedDocument.auctionId,

    assetId:
      generatedDocument.assetId,

    paymentId:
      generatedDocument.paymentId,

    invoiceId:
      generatedDocument.invoiceId,

    deliveryId:
      generatedDocument.deliveryId,

    assetName:
      generatedDocument.assetName ??
      purchase?.assetName ??
      'Activo asociado',

    assetCode:
      generatedDocument.assetCode ??
      purchase?.assetCode,

    serialNumber:
      generatedDocument.serialNumber,

    buyerUserId:
      normalizeEmail(
        generatedDocument.buyerUserId,
      ),

    buyerDisplayName:
      generatedDocument
        .buyerDisplayName,

    buyerEmail:
      normalizeEmail(
        generatedDocument.buyerEmail,
      ),

    amount:
      generatedDocument.amount,

    currency:
      generatedDocument.currency,

    documentNumber:
      generatedDocument.documentNumber,

    fileName:
      normalizeOptionalText(
        generatedDocument.fileName,
      ),

    documentUrl,

    documentStoragePath:
      normalizeOptionalText(
        generatedDocument.storagePath,
      ),

    documentContentType:
      generatedDocument.contentType,

    documentId:
      generatedDocument.verificationCode,

    verificationCode:
      generatedDocument.verificationCode,

    sha256:
      generatedDocument.sha256,

    version:
      generatedDocument.version,

    generatedBy:
      generatedDocument.generatedBy,

    recipientSignedAt:
      generatedDocument
        .recipientSignedAt,

    recipientSignedByUserId:
      generatedDocument
        .recipientSignedByUserId,

    recipientSignedByDisplayName:
      generatedDocument
        .recipientSignedByDisplayName,

    recipientSignatureUrl:
      generatedDocument
        .recipientSignatureUrl,

    tiValidatedAt:
      generatedDocument.tiValidatedAt,

    tiValidatedByUserId:
      generatedDocument
        .tiValidatedByUserId,

    tiValidatedByDisplayName:
      generatedDocument
        .tiValidatedByDisplayName,

    tiSignatureUrl:
      generatedDocument.tiSignatureUrl,

    availableAt:
      generatedDocument.generatedAt,

    observation:
      generatedDocument.documentType ===
        'QROMA_PURCHASE_RECEIPT'
        ? 'Comprobante interno generado automáticamente por Qroma Exchange.'
        : generatedDocument.documentType ===
            'DELIVERY_ACT'
          ? 'Acta de entrega generada automáticamente por Qroma Exchange.'
          : undefined,

    failureReason:
      generatedDocument.failureReason,

    createdAt:
      generatedDocument.createdAt,

    updatedAt:
      generatedDocument.updatedAt,
  }
}

function isVisibleInvoiceStatus(
  status: Invoice['status'],
) {
  return (
    status === 'REQUESTED' ||
    status === 'ISSUED' ||
    status === 'AVAILABLE' ||
    status === 'OBSERVED'
  )
}

function isVisibleGeneratedDocument(
  document:
    GeneratedDocument,
) {
  return (
    document.status ===
      'AVAILABLE' ||
    document.status ===
      'GENERATING' ||
    document.status ===
      'FAILED'
  )
}

export async function getCollaboratorDocuments(
  userId: string,
): Promise<CollaboratorDocument[]> {
  await ensureFirebaseSession()

  const normalizedUserId =
    normalizeEmail(userId)

  if (!normalizedUserId) {
    throw new Error(
      'No se pueden consultar los documentos sin un usuario válido.',
    )
  }

  const invoicesQuery = query(
    collection(
      db,
      INVOICES_COLLECTION,
    ),
    where(
      'buyerUserId',
      '==',
      normalizedUserId,
    ),
  )

  const generatedDocumentsQuery =
    query(
      collection(
        db,
        GENERATED_DOCUMENTS_COLLECTION,
      ),
      where(
        'buyerUserId',
        '==',
        normalizedUserId,
      ),
    )

  const purchasesQuery = query(
    collection(
      db,
      PURCHASES_COLLECTION,
    ),
    where(
      'buyerUserId',
      '==',
      normalizedUserId,
    ),
  )

  const [
    invoiceSnapshot,
    generatedDocumentSnapshot,
    purchaseSnapshot,
  ] = await Promise.all([
    getDocs(invoicesQuery),

    getDocs(
      generatedDocumentsQuery,
    ),

    getDocs(purchasesQuery),
  ])

  const purchasesById =
    new Map<string, Purchase>()

  purchaseSnapshot.docs.forEach(
    (documentSnapshot) => {
      const purchase =
        documentSnapshot.data() as Purchase

      purchasesById.set(
        purchase.id,
        purchase,
      )
    },
  )

  const officialDocuments =
    invoiceSnapshot.docs
      .map(
        (documentSnapshot) => {
          const invoice = {
            id:
              documentSnapshot.id,

            ...documentSnapshot.data(),
          } as InvoiceWithStorageDocument

          return mapOfficialDocument(
            invoice,
            purchasesById.get(
              invoice.purchaseId,
            ),
          )
        },
      )
      .filter((document) =>
        isVisibleInvoiceStatus(
          document.status as
            Invoice['status'],
        ),
      )

  const generatedDocuments =
    generatedDocumentSnapshot.docs
      .map(
        (documentSnapshot) => {
          const generatedDocument = {
            id:
              documentSnapshot.id,

            ...documentSnapshot.data(),
          } as GeneratedDocument

          return {
            generatedDocument,

            document:
              mapGeneratedDocument(
                generatedDocument,

                purchasesById.get(
                  generatedDocument
                    .purchaseId,
                ),
              ),
          }
        },
      )
      .filter(({ generatedDocument }) =>
        isVisibleGeneratedDocument(
          generatedDocument,
        ),
      )
      .map(
        ({ document }) =>
          document,
      )

  return [
    ...officialDocuments,
    ...generatedDocuments,
  ].sort(compareDocuments)
}

export async function getCollaboratorDocumentGroups(
  userId: string,
): Promise<
  CollaboratorPurchaseDocumentGroup[]
> {
  const documents =
    await getCollaboratorDocuments(
      userId,
    )

  const groupsByPurchase =
    new Map<
      string,
      CollaboratorPurchaseDocumentGroup
    >()

  documents.forEach((document) => {
    const currentGroup =
      groupsByPurchase.get(
        document.purchaseId,
      )

    if (!currentGroup) {
      groupsByPurchase.set(
        document.purchaseId,
        {
          purchaseId:
            document.purchaseId,

          auctionId:
            document.auctionId,

          assetId:
            document.assetId,

          assetName:
            document.assetName,

          assetCode:
            document.assetCode,

          buyerUserId:
            document.buyerUserId,

          buyerDisplayName:
            document.buyerDisplayName,

          buyerEmail:
            document.buyerEmail,

          amount:
            document.amount,

          currency:
            document.currency,

          latestDocumentAt:
            getDocumentDisplayDate(
              document,
            ),

          officialDocuments: [],

          qromaDocuments: [],

          deliveryDocuments: [],

          documents: [],
        },
      )
    }

    const group =
      groupsByPurchase.get(
        document.purchaseId,
      )

    if (!group) {
      return
    }

    group.documents.push(
      document,
    )

    if (
      document.documentType ===
        'OFFICIAL_INVOICE' ||
      document.documentType ===
        'OFFICIAL_RECEIPT'
    ) {
      group.officialDocuments.push(
        document,
      )
    }

    if (
      document.documentType ===
        'QROMA_PURCHASE_RECEIPT'
    ) {
      group.qromaDocuments.push(
        document,
      )
    }

    if (
      document.documentType ===
        'DELIVERY_ACT'
    ) {
      group.deliveryDocuments.push(
        document,
      )
    }

    const currentTimestamp =
      getTimestamp(
        group.latestDocumentAt,
      )

    const documentTimestamp =
      getTimestamp(
        getDocumentDisplayDate(
          document,
        ),
      )

    if (
      documentTimestamp >
      currentTimestamp
    ) {
      group.latestDocumentAt =
        getDocumentDisplayDate(
          document,
        )
    }
  })

  return Array.from(
    groupsByPurchase.values(),
  )
    .map((group) => {
      return {
        ...group,

        officialDocuments:
          group.officialDocuments.sort(
            compareDocuments,
          ),

        qromaDocuments:
          group.qromaDocuments.sort(
            compareDocuments,
          ),

        deliveryDocuments:
          group.deliveryDocuments.sort(
            compareDocuments,
          ),

        documents:
          group.documents.sort(
            compareDocuments,
          ),
      }
    })
    .sort(
      (firstGroup, secondGroup) =>
        getTimestamp(
          secondGroup.latestDocumentAt,
        ) -
        getTimestamp(
          firstGroup.latestDocumentAt,
        ),
    )
}

export function getDocumentDisplayDate(
  document:
    CollaboratorDocument,
) {
  return (
    document.issueDate ??
    document.availableAt ??
    document.requestedAt ??
    document.updatedAt ??
    document.createdAt
  )
}

export function getCollaboratorDocumentLabel(
  document:
    CollaboratorDocument,
) {
  switch (
    document.documentType
  ) {
    case 'OFFICIAL_INVOICE':
      return 'Factura oficial'

    case 'OFFICIAL_RECEIPT':
      return 'Boleta oficial'

    case 'QROMA_PURCHASE_RECEIPT':
      return 'Comprobante Qroma Exchange'

    case 'DELIVERY_ACT':
      return 'Acta de entrega'

    default:
      return 'Documento'
  }
}

export function getCollaboratorDocumentDescription(
  document:
    CollaboratorDocument,
) {
  switch (
    document.documentType
  ) {
    case 'OFFICIAL_INVOICE':
      return 'Documento tributario registrado por Servicios Sociales.'

    case 'OFFICIAL_RECEIPT':
      return 'Boleta registrada por Servicios Sociales.'

    case 'QROMA_PURCHASE_RECEIPT':
      return 'Constancia interna de compra, pago y entrega completada.'

    case 'DELIVERY_ACT':
      return 'Acta interna de entrega y conformidad del activo.'

    default:
      return 'Documento asociado a la compra.'
  }
}

export function canOpenCollaboratorDocument(
  document:
    CollaboratorDocument,
) {
  return (
    document.status ===
      'AVAILABLE' &&
    Boolean(
      document.documentUrl,
    )
  )
}

export function canDownloadCollaboratorDocument(
  document:
    CollaboratorDocument,
) {
  return (
    document.status ===
      'AVAILABLE' &&
    Boolean(
      document.documentStoragePath,
    )
  )
}

export function openCollaboratorDocument(
  document:
    CollaboratorDocument,
) {
  if (
    !canOpenCollaboratorDocument(
      document,
    ) ||
    !document.documentUrl
  ) {
    throw new Error(
      'El PDF todavía no está disponible para visualizar.',
    )
  }

  /*
   * La página decidirá cómo mostrar la URL en
   * el visor interno. La función devuelve la URL
   * y no abre OneDrive ni otra pestaña.
   */
  return document.documentUrl
}

function validateDocumentStoragePath(
  documentStoragePath: string,
) {
  const normalizedPath =
    documentStoragePath.trim()

  const isGeneratedDocument =
    normalizedPath.startsWith(
      'generated-documents/',
    )

  const isOfficialDocument =
    normalizedPath.startsWith(
      'invoice-documents/',
    )

  if (
    !isGeneratedDocument &&
    !isOfficialDocument
  ) {
    throw new Error(
      'La ruta del documento no pertenece al almacenamiento autorizado.',
    )
  }

  return normalizedPath
}

export async function downloadCollaboratorDocument(
  document:
    CollaboratorDocument,
) {
  if (
    !canDownloadCollaboratorDocument(
      document,
    ) ||
    !document.documentStoragePath
  ) {
    throw new Error(
      'El PDF todavía no está almacenado en Qroma Exchange.',
    )
  }

  const normalizedPath =
    validateDocumentStoragePath(
      document.documentStoragePath,
    )

  const documentReference =
    ref(
      storage,
      normalizedPath,
    )

  const documentBlob =
    await getBlob(
      documentReference,
      MAXIMUM_DOCUMENT_SIZE,
    )

  const temporaryUrl =
    URL.createObjectURL(
      documentBlob,
    )

  const link =
    window.document.createElement(
      'a',
    )

  const defaultFileName =
    `${getCollaboratorDocumentLabel(
      document,
    )
      .normalize('NFD')
      .replace(
        /[\u0300-\u036f]/g,
        '',
      )
      .replace(
        /[^a-zA-Z0-9_-]+/g,
        '-',
      )
      .toLowerCase()}-${
      document.documentNumber ??
      document.id
    }.pdf`

  link.href = temporaryUrl

  link.download =
    document.fileName ??
    defaultFileName

  window.document.body.appendChild(
    link,
  )

  link.click()
  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(
      temporaryUrl,
    )
  }, 1_000)
}
