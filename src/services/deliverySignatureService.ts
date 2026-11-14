import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTaskSnapshot,
} from 'firebase/storage'
import {
  ensureFirebaseSession,
  storage,
} from '../config/firebase'

const MAXIMUM_SIGNATURE_SIZE =
  2 * 1024 * 1024

export interface DeliverySignatureUploadResult {
  signatureUrl: string

  signatureStoragePath: string

  signatureFileName: string

  signatureContentType:
    'image/png'

  signatureUploadedAt: string
}

export type SignatureUploadProgressCallback =
  (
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

export function validateSignatureBlob(
  signatureBlob: Blob,
) {
  if (
    signatureBlob.type !==
      'image/png'
  ) {
    throw new Error(
      'La firma debe generarse como imagen PNG.',
    )
  }

  if (
    signatureBlob.size === 0
  ) {
    throw new Error(
      'La imagen de la firma está vacía.',
    )
  }

  if (
    signatureBlob.size >
    MAXIMUM_SIGNATURE_SIZE
  ) {
    throw new Error(
      'La firma no debe superar los 2 MB.',
    )
  }
}

export async function uploadRecipientSignature(
  deliveryId: string,
  signatureBlob: Blob,
  onProgress?:
    SignatureUploadProgressCallback,
): Promise<
  DeliverySignatureUploadResult
> {
  await ensureFirebaseSession()

  validateSignatureBlob(
    signatureBlob,
  )

  const safeDeliveryId =
    sanitizePathValue(
      deliveryId,
    )

  if (!safeDeliveryId) {
    throw new Error(
      'La entrega no tiene un identificador válido.',
    )
  }

  /*
   * Usamos una ruta determinista.
   * Si la operación se reintenta antes de confirmar,
   * reemplaza el archivo temporal de esa entrega.
   */
  const signatureFileName =
    'firma-colaborador.png'

  const signatureStoragePath = [
    'delivery-signatures',
    safeDeliveryId,
    'recipient',
    signatureFileName,
  ].join('/')

  const signatureReference =
    ref(
      storage,
      signatureStoragePath,
    )

  const uploadTask =
    uploadBytesResumable(
      signatureReference,
      signatureBlob,
      {
        contentType:
          'image/png',

        cacheControl:
          'private,max-age=3600',

        customMetadata: {
          deliveryId:
            safeDeliveryId,

          signatureType:
            'RECIPIENT',

          source:
            'QROMA_EXCHANGE',
        },
      },
    )

  const snapshot =
    await new Promise<
      UploadTaskSnapshot
    >((resolve, reject) => {
      uploadTask.on(
        'state_changed',

        (currentSnapshot) => {
          const progress =
            currentSnapshot
              .totalBytes > 0
              ? Math.round(
                  (
                    currentSnapshot
                      .bytesTransferred /
                    currentSnapshot
                      .totalBytes
                  ) * 100,
                )
              : 0

          onProgress?.(
            progress,
          )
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
    })

  const signatureUrl =
    await getDownloadURL(
      snapshot.ref,
    )

  return {
    signatureUrl,

    signatureStoragePath,

    signatureFileName,

    signatureContentType:
      'image/png',

    signatureUploadedAt:
      new Date().toISOString(),
  }
}

/*
 * Se usa únicamente para limpiar un archivo
 * subido cuando Firestore rechaza posteriormente
 * la confirmación.
 */
export async function deleteRecipientSignature(
  signatureStoragePath: string,
) {
  await ensureFirebaseSession()

  const normalizedPath =
    signatureStoragePath.trim()

  if (
    !normalizedPath.startsWith(
      'delivery-signatures/',
    )
  ) {
    return
  }

  try {
    await deleteObject(
      ref(
        storage,
        normalizedPath,
      ),
    )
  } catch (error) {
    console.warn(
      'No se pudo limpiar la firma temporal:',
      error,
    )
  }
}
