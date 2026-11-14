import {
  createHash,
  randomUUID,
} from 'node:crypto'
import {
  getApps,
  initializeApp,
} from 'firebase-admin/app'
import {
  FieldValue,
  getFirestore,
} from 'firebase-admin/firestore'
import {
  getDownloadURL,
  getStorage,
} from 'firebase-admin/storage'
import { logger } from 'firebase-functions'
import {
  onDocumentUpdated,
} from 'firebase-functions/v2/firestore'
import {
  createDeliveryActPdf,
  createPurchaseReceiptPdf,
  type PurchaseDocumentData,
} from './pdfTemplates'

if (getApps().length === 0) {
  initializeApp()
}

const db = getFirestore()

const DELIVERIES_COLLECTION =
  'deliveries'

const PURCHASES_COLLECTION =
  'purchases'

const PAYMENTS_COLLECTION =
  'payments'

const INVOICES_COLLECTION =
  'invoices'

const GENERATED_DOCUMENTS_COLLECTION =
  'generatedDocuments'

interface GenericRecord {
  [key: string]: unknown
}

interface RelatedDocument {
  id: string
  data: GenericRecord
}

function removeUndefinedProperties(
  value: Record<string, unknown>,
) {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, propertyValue]) =>
        propertyValue !== undefined,
    ),
  )
}

function readText(
  record: GenericRecord,
  ...fieldNames: string[]
) {
  for (
    const fieldName of fieldNames
  ) {
    const value =
      record[fieldName]

    if (
      typeof value === 'string' &&
      value.trim()
    ) {
      return value.trim()
    }
  }

  return undefined
}

function readNumber(
  record: GenericRecord,
  ...fieldNames: string[]
) {
  for (
    const fieldName of fieldNames
  ) {
    const value =
      record[fieldName]

    if (
      typeof value === 'number' &&
      Number.isFinite(value)
    ) {
      return value
    }
  }

  return undefined
}

function sanitizeFileSegment(
  value: string,
) {
  return value
    .trim()
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .replace(
      /[^a-zA-Z0-9_-]+/g,
      '-',
    )
    .replace(
      /^-+|-+$/g,
      '',
    )
}

function getPurchaseSuffix(
  purchaseId: string,
  length: number,
) {
  return purchaseId
    .replace(
      /[^a-zA-Z0-9]/g,
      '',
    )
    .slice(-length)
    .toUpperCase()
    .padStart(
      length,
      '0',
    )
}

function createDocumentNumber(
  prefix: string,
  purchaseId: string,
  year: number,
) {
  return `${prefix}-${year}-${getPurchaseSuffix(
    purchaseId,
    10,
  )}`
}

function createVerificationCode(
  purchaseId: string,
  year: number,
) {
  return `QX-${year}-${getPurchaseSuffix(
    purchaseId,
    8,
  )}`
}

function getSha256(
  fileBuffer: Buffer,
) {
  return createHash('sha256')
    .update(fileBuffer)
    .digest('hex')
}

async function findRelatedDocument(
  collectionName: string,
  documentId?: string,
  purchaseId?: string,
): Promise<RelatedDocument | null> {
  if (documentId) {
    const snapshot =
      await db
        .collection(
          collectionName,
        )
        .doc(documentId)
        .get()

    if (snapshot.exists) {
      return {
        id: snapshot.id,

        data:
          snapshot.data() ??
          {},
      }
    }
  }

  if (!purchaseId) {
    return null
  }

  const querySnapshot =
    await db
      .collection(
        collectionName,
      )
      .where(
        'purchaseId',
        '==',
        purchaseId,
      )
      .limit(1)
      .get()

  if (querySnapshot.empty) {
    return null
  }

  const snapshot =
    querySnapshot.docs[0]

  return {
    id: snapshot.id,
    data: snapshot.data(),
  }
}

async function uploadGeneratedPdf(
  storagePath: string,
  fileBuffer: Buffer,
  customMetadata: Record<
    string,
    string
  >,
) {
  const bucket =
    getStorage().bucket()

  const file =
    bucket.file(storagePath)

  const downloadToken =
    randomUUID()

  await file.save(
    fileBuffer,
    {
      resumable: false,

      contentType:
        'application/pdf',

      metadata: {
        cacheControl:
          'private, max-age=3600',

        metadata: {
          ...customMetadata,

          firebaseStorageDownloadTokens:
            downloadToken,
        },
      },
    },
  )

  const downloadUrl =
    await getDownloadURL(file)

  return {
    storagePath,
    downloadUrl,

    fileSize:
      fileBuffer.byteLength,
  }
}

async function persistGeneratedDocument(
  input: {
    id: string

    documentNumber: string

    documentType:
      | 'QROMA_PURCHASE_RECEIPT'
      | 'DELIVERY_ACT'

    fileName: string

    storageFolder:
      | 'purchase-receipt'
      | 'delivery-act'

    pdfBytes: Uint8Array

    data: PurchaseDocumentData

    invoiceId?: string
  },
) {
  const reference =
    db.collection(
      GENERATED_DOCUMENTS_COLLECTION,
    ).doc(input.id)

  const existingSnapshot =
    await reference.get()

  const existingData =
    existingSnapshot.data()

  if (
    existingSnapshot.exists &&
    existingData?.status ===
      'AVAILABLE'
  ) {
    logger.info(
      `El documento ${input.id} ya está disponible.`,
    )

    return
  }

  const now =
    new Date().toISOString()

  /*
   * Firestore no admite propiedades con valor
   * undefined. Los campos opcionales se eliminan
   * antes de guardar el documento inicial.
   */
  const initialDocumentData =
    removeUndefinedProperties({
      id: input.id,

      documentNumber:
        input.documentNumber,

      documentType:
        input.documentType,

      purchaseId:
        input.data.purchaseId,

      auctionId:
        input.data.auctionId,

      assetId:
        input.data.assetId,

      paymentId:
        input.data.paymentId,

      invoiceId:
        input.invoiceId,

      deliveryId:
        input.data.deliveryId,

      buyerUserId:
        input.data.buyerEmail
          .trim()
          .toLowerCase(),

      buyerDisplayName:
        input.data
          .buyerDisplayName,

      buyerEmail:
        input.data.buyerEmail
          .trim()
          .toLowerCase(),

      assetName:
        input.data.assetName,

      assetCode:
        input.data.assetCode,

      serialNumber:
        input.data.serialNumber,

      amount:
        input.data.amount,

      currency: 'PEN',

      status: 'GENERATING',

      version:
        input.data.version,

      verificationCode:
        input.data
          .verificationCode,

      generatedBy:
        'QROMA_EXCHANGE_SYSTEM',

      recipientSignedAt:
        input.data
          .recipientConfirmedAt,

      recipientSignedByUserId:
        input.data
          .recipientSignedByUserId,

      recipientSignedByDisplayName:
        input.data
          .recipientSignedByDisplayName,

      recipientSignatureUrl:
        input.data
          .recipientSignatureUrl,

      tiValidatedAt:
        input.data
          .tiValidatedAt,

      tiValidatedByUserId:
        input.data
          .tiValidatedByUserId,

      tiValidatedByDisplayName:
        input.data
          .tiValidatedByDisplayName,

      tiSignatureUrl:
        input.data
          .tiSignatureUrl,

      createdAt:
        existingData
          ?.createdAt ??
        now,

      updatedAt: now,
    })

  await reference.set(
    initialDocumentData,
    {
      merge: true,
    },
  )

  try {
    const fileBuffer =
      Buffer.from(
        input.pdfBytes,
      )

    const sha256 =
      getSha256(fileBuffer)

    const safePurchaseId =
      sanitizeFileSegment(
        input.data.purchaseId,
      )

    const storagePath = [
      'generated-documents',
      safePurchaseId,
      input.storageFolder,
      input.fileName,
    ].join('/')

    const uploadedDocument =
      await uploadGeneratedPdf(
        storagePath,
        fileBuffer,
        {
          generatedDocumentId:
            input.id,

          purchaseId:
            input.data.purchaseId,

          documentType:
            input.documentType,

          verificationCode:
            input.data
              .verificationCode,

          sha256,
        },
      )

    await reference.set(
      {
        status: 'AVAILABLE',

        fileName:
          input.fileName,

        storagePath:
          uploadedDocument
            .storagePath,

        downloadUrl:
          uploadedDocument
            .downloadUrl,

        contentType:
          'application/pdf',

        fileSize:
          uploadedDocument
            .fileSize,

        sha256,

        generatedAt:
          input.data.generatedAt,

        failureReason:
          FieldValue.delete(),

        updatedAt:
          new Date()
            .toISOString(),
      },
      {
        merge: true,
      },
    )
  } catch (error) {
    logger.error(
      `No se pudo generar ${input.id}.`,
      error,
    )

    await reference.set(
      {
        status: 'FAILED',

        failureReason:
          error instanceof Error
            ? error.message
            : 'Error desconocido durante la generación.',

        updatedAt:
          new Date()
            .toISOString(),
      },
      {
        merge: true,
      },
    )

    throw error
  }
}

export async function generatePurchaseDocuments(
  deliveryId: string,
) {
  const deliverySnapshot =
    await db
      .collection(
        DELIVERIES_COLLECTION,
      )
      .doc(deliveryId)
      .get()

  if (
    !deliverySnapshot.exists
  ) {
    throw new Error(
      `La entrega ${deliveryId} no existe.`,
    )
  }

  const delivery =
    deliverySnapshot.data() as
      GenericRecord

  const deliveryStatus =
    readText(
      delivery,
      'status',
    )

  if (
    deliveryStatus !==
      'COMPLETED'
  ) {
    logger.info(
      `La entrega ${deliveryId} todavía no está completada.`,
    )

    return
  }

  const purchaseId =
    readText(
      delivery,
      'purchaseId',
    )

  if (!purchaseId) {
    throw new Error(
      'La entrega no contiene purchaseId.',
    )
  }

  const purchaseSnapshot =
    await db
      .collection(
        PURCHASES_COLLECTION,
      )
      .doc(purchaseId)
      .get()

  if (
    !purchaseSnapshot.exists
  ) {
    throw new Error(
      `La compra ${purchaseId} no existe.`,
    )
  }

  const purchase =
    purchaseSnapshot.data() as
      GenericRecord

  if (
    readText(
      purchase,
      'status',
    ) !== 'DELIVERED'
  ) {
    logger.info(
      `La compra ${purchaseId} todavía no está entregada.`,
    )

    return
  }

  const paymentId =
    readText(
      purchase,
      'paymentId',
    )

  const paymentResult =
    await findRelatedDocument(
      PAYMENTS_COLLECTION,
      paymentId,
      purchaseId,
    )

  if (!paymentResult) {
    throw new Error(
      `No se encontró el pago de ${purchaseId}.`,
    )
  }

  const payment =
    paymentResult.data

  if (
    readText(
      payment,
      'status',
    ) !== 'VALIDATED'
  ) {
    logger.info(
      `El pago ${paymentResult.id} todavía no está validado.`,
    )

    return
  }

  const invoiceId =
    readText(
      purchase,
      'invoiceId',
    )

  const invoiceResult =
    await findRelatedDocument(
      INVOICES_COLLECTION,
      invoiceId,
      purchaseId,
    )

  const invoice =
    invoiceResult?.data

  const generatedAt =
    new Date().toISOString()

  const year =
    new Date().getFullYear()

  const assetId =
    readText(
      purchase,
      'assetId',
    ) ??
    readText(
      delivery,
      'assetId',
    ) ??
    'ACTIVO'

  const assetName =
    readText(
      purchase,
      'assetName',
    ) ??
    readText(
      delivery,
      'assetName',
    ) ??
    'Activo asociado'

  const buyerEmail =
    readText(
      purchase,
      'buyerEmail',
      'buyerUserId',
    )

  if (!buyerEmail) {
    throw new Error(
      'La compra no contiene el correo del colaborador.',
    )
  }

  const amount =
    readNumber(
      purchase,
      'amount',
      'winningAmount',
      'totalAmount',
    ) ??
    readNumber(
      payment,
      'expectedAmount',
      'reportedAmount',
      'amount',
    )

  if (
    amount === undefined
  ) {
    throw new Error(
      'La compra no contiene un importe válido.',
    )
  }

  const auctionId =
    readText(
      purchase,
      'auctionId',
    ) ??
    'SIN-SUBASTA'

  const verificationCode =
    createVerificationCode(
      purchaseId,
      year,
    )

  const commonData:
    PurchaseDocumentData = {
      documentNumber: '',

      purchaseId,
      auctionId,
      assetId,

      paymentId:
        paymentResult.id,

      invoiceId:
        invoiceResult?.id,

      invoiceNumber:
        invoice
          ? readText(
              invoice,
              'invoiceNumber',
              'documentNumber',
            )
          : undefined,

      deliveryId,

      buyerDisplayName:
        readText(
          purchase,
          'buyerDisplayName',
        ) ??
        readText(
          delivery,
          'recipientName',
        ) ??
        'Colaborador',

      buyerEmail,

      buyerDocument:
        readText(
          purchase,
          'buyerDocument',
        ),

      assetName,

      assetCode:
        readText(
          purchase,
          'assetCode',
        ) ??
        readText(
          delivery,
          'assetCode',
        ),

      serialNumber:
        readText(
          purchase,
          'serialNumber',
          'imei',
        ),

      amount,

      currency: 'PEN',

      paymentReportedAt:
        readText(
          payment,
          'reportedAt',
          'createdAt',
        ),

      paymentValidatedAt:
        readText(
          payment,
          'validatedAt',
          'reviewedAt',
          'updatedAt',
        ),

      invoiceIssuedAt:
        invoice
          ? readText(
              invoice,
              'issueDate',
              'issuedAt',
              'registeredAt',
            )
          : undefined,

      deliveryLocation:
        readText(
          delivery,
          'deliveryLocation',
          'location',
        ),

      scheduledAt:
        readText(
          delivery,
          'scheduledAt',
        ),

      recipientConfirmedAt:
        readText(
          delivery,
          'recipientConfirmedAt',
        ),

      completedAt:
        readText(
          delivery,
          'deliveredAt',
          'completedAt',
          'updatedAt',
        ),

      recipientName:
        readText(
          delivery,
          'recipientName',
        ),

      recipientDocument:
        readText(
          delivery,
          'recipientDocument',
        ),

      recipientSignedByUserId:
        readText(
          delivery,
          'recipientSignedByUserId',
          'recipientConfirmedByUserId',
        ),

      recipientSignedByDisplayName:
        readText(
          delivery,
          'recipientSignedByDisplayName',
          'recipientConfirmedByDisplayName',
          'recipientName',
        ),

      recipientSignatureUrl:
        readText(
          delivery,
          'recipientSignatureUrl',
        ),

      tiValidatedByUserId:
        readText(
          delivery,
          'tiValidatedByUserId',
          'validatedByUserId',
        ),

      tiValidatedByDisplayName:
        readText(
          delivery,
          'tiValidatedByDisplayName',
          'validatedByDisplayName',
        ),

      tiValidatedAt:
        readText(
          delivery,
          'tiValidatedAt',
          'validatedAt',
        ),

      tiSignatureUrl:
        readText(
          delivery,
          'tiSignatureUrl',
        ),

      verificationCode,

      generatedAt,

      version: 1,
    }

  const receiptDocumentNumber =
    createDocumentNumber(
      'QX',
      purchaseId,
      year,
    )

  const actDocumentNumber =
    createDocumentNumber(
      'ACT-QX',
      purchaseId,
      year,
    )

  const receiptData:
    PurchaseDocumentData = {
      ...commonData,

      documentNumber:
        receiptDocumentNumber,
    }

  const actData:
    PurchaseDocumentData = {
      ...commonData,

      documentNumber:
        actDocumentNumber,
    }

  const [
    receiptPdfBytes,
    deliveryActPdfBytes,
  ] = await Promise.all([
    createPurchaseReceiptPdf(
      receiptData,
    ),

    createDeliveryActPdf(
      actData,
    ),
  ])

  const safeAssetCode =
    sanitizeFileSegment(
      commonData.assetCode ??
        assetId,
    )

  await Promise.all([
    persistGeneratedDocument({
      id:
        `QX-RECEIPT-${purchaseId}`,

      documentNumber:
        receiptDocumentNumber,

      documentType:
        'QROMA_PURCHASE_RECEIPT',

      fileName:
        `Comprobante_${receiptDocumentNumber}_${safeAssetCode}.pdf`,

      storageFolder:
        'purchase-receipt',

      pdfBytes:
        receiptPdfBytes,

      data:
        receiptData,

      invoiceId:
        invoiceResult?.id,
    }),

    persistGeneratedDocument({
      id:
        `QX-ACT-${purchaseId}`,

      documentNumber:
        actDocumentNumber,

      documentType:
        'DELIVERY_ACT',

      fileName:
        `Acta_${actDocumentNumber}_${safeAssetCode}.pdf`,

      storageFolder:
        'delivery-act',

      pdfBytes:
        deliveryActPdfBytes,

      data:
        actData,

      invoiceId:
        invoiceResult?.id,
    }),
  ])

  logger.info(
    `Documentos generados para la compra ${purchaseId}.`,
  )
}

export const generateDocumentsOnDeliveryCompleted =
  onDocumentUpdated(
    {
      document:
        'deliveries/{deliveryId}',

      region:
        'southamerica-west1',

      memory:
        '512MiB',

      timeoutSeconds:
        120,
    },

    async (event) => {
      const before =
        event.data?.before.data()

      const after =
        event.data?.after.data()

      if (
        !before ||
        !after
      ) {
        return
      }

      const previousStatus =
        before.status

      const currentStatus =
        after.status

      if (
        previousStatus ===
          'COMPLETED' ||
        currentStatus !==
          'COMPLETED'
      ) {
        return
      }

      await generatePurchaseDocuments(
        event.params.deliveryId,
      )
    },
  )
