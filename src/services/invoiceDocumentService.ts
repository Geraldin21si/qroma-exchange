import {
  getBlob,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTaskSnapshot,
} from 'firebase/storage'
import {
  ensureFirebaseSession,
  storage,
} from '../config/firebase'

const MAXIMUM_PDF_SIZE =
  10 * 1024 * 1024

export interface InvoiceDocumentUploadResult {
  documentUrl: string

  documentStoragePath: string

  documentFileName: string

  documentContentType:
    'application/pdf'

  documentUploadedAt: string
}

export type InvoiceUploadProgressCallback = (
  progress: number,
) => void

function sanitizePathValue(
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

function sanitizeFileName(
  fileName: string,
) {
  const baseName = fileName
    .replace(/\.[^/.]+$/, '')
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
    .toLowerCase()

  return `${
    baseName ||
    'factura-qroma'
  }.pdf`
}

export function validateInvoiceDocument(
  file: File,
) {
  const isPdfContentType =
    file.type ===
    'application/pdf'

  const isPdfExtension =
    file.name
      .toLowerCase()
      .endsWith('.pdf')

  if (
    !isPdfContentType ||
    !isPdfExtension
  ) {
    throw new Error(
      'El documento debe ser un archivo PDF.',
    )
  }

  if (file.size === 0) {
    throw new Error(
      'El PDF seleccionado está vacío.',
    )
  }

  if (
    file.size >
    MAXIMUM_PDF_SIZE
  ) {
    throw new Error(
      'El PDF no debe superar los 10 MB.',
    )
  }
}

export async function uploadInvoiceDocument(
  invoiceId: string,
  purchaseId: string,
  file: File,
  onProgress?:
    InvoiceUploadProgressCallback,
): Promise<InvoiceDocumentUploadResult> {
  await ensureFirebaseSession()

  validateInvoiceDocument(file)

  const safeInvoiceId =
    sanitizePathValue(invoiceId)

  const safePurchaseId =
    sanitizePathValue(purchaseId)

  if (
    !safeInvoiceId ||
    !safePurchaseId
  ) {
    throw new Error(
      'La factura o la compra no tienen un identificador válido.',
    )
  }

  const safeFileName =
    sanitizeFileName(file.name)

  const uniquePrefix =
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID ===
      'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 10)}`

  const documentStoragePath = [
    'invoice-documents',
    safePurchaseId,
    safeInvoiceId,
    `${uniquePrefix}-${safeFileName}`,
  ].join('/')

  const documentReference =
    ref(
      storage,
      documentStoragePath,
    )

  const uploadTask =
    uploadBytesResumable(
      documentReference,
      file,
      {
        contentType:
          'application/pdf',

        customMetadata: {
          invoiceId:
            safeInvoiceId,

          purchaseId:
            safePurchaseId,

          originalFileName:
            file.name,

          source:
            'QROMA_EXCHANGE_INVOICE',
        },
      },
    )

  const snapshot =
    await new Promise<UploadTaskSnapshot>(
      (resolve, reject) => {
        uploadTask.on(
          'state_changed',

          (currentSnapshot) => {
            const progress =
              currentSnapshot.totalBytes >
              0
                ? Math.round(
                    (
                      currentSnapshot
                        .bytesTransferred /
                      currentSnapshot
                        .totalBytes
                    ) * 100,
                  )
                : 0

            onProgress?.(progress)
          },

          (uploadError) => {
            reject(uploadError)
          },

          () => {
            resolve(
              uploadTask.snapshot,
            )
          },
        )
      },
    )

  const documentUrl =
    await getDownloadURL(
      snapshot.ref,
    )

  return {
    documentUrl,

    documentStoragePath,

    documentFileName:
      file.name,

    documentContentType:
      'application/pdf',

    documentUploadedAt:
      new Date().toISOString(),
  }
}

export async function downloadInvoiceDocument(
  documentStoragePath: string,
  fileName: string,
) {
  await ensureFirebaseSession()

  const normalizedPath =
    documentStoragePath.trim()

  if (
    !normalizedPath.startsWith(
      'invoice-documents/',
    )
  ) {
    throw new Error(
      'La ruta del documento no es válida.',
    )
  }

  const documentReference =
    ref(
      storage,
      normalizedPath,
    )

  const documentBlob =
    await getBlob(
      documentReference,
      MAXIMUM_PDF_SIZE,
    )

  const temporaryUrl =
    URL.createObjectURL(
      documentBlob,
    )

  const link =
    document.createElement('a')

  link.href = temporaryUrl

  link.download =
    fileName
      .toLowerCase()
      .endsWith('.pdf')
      ? fileName
      : `${fileName}.pdf`

  document.body.appendChild(link)

  link.click()
  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(
      temporaryUrl,
    )
  }, 1_000)
}
