import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage'
import { storage } from '../config/firebase'

const MAXIMUM_IMAGE_SIZE =
  5 * 1024 * 1024

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

const ALLOWED_IMAGE_EXTENSIONS =
  new Set([
    'jpg',
    'jpeg',
    'png',
    'webp',
  ])

export interface AuctionImageUploadResult {
  imageUrl: string
  imageStoragePath: string
  imageFileName: string
  imageContentType: string
  imageUploadedAt: string
}

function getFileExtension(
  fileName: string,
) {
  return (
    fileName
      .split('.')
      .pop()
      ?.trim()
      .toLowerCase() ?? ''
  )
}

function sanitizeFileName(
  fileName: string,
) {
  const extension =
    getFileExtension(fileName) || 'jpg'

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
    baseName || 'fotografia-activo'
  }.${extension}`
}

function sanitizeAuctionId(
  auctionId: string,
) {
  return auctionId
    .trim()
    .replace(
      /[^a-zA-Z0-9_-]+/g,
      '-',
    )
    .replace(
      /^-+|-+$/g,
      '',
    )
}

function createUniqueFilePrefix() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID ===
      'function'
  ) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 10)}`
}

export function validateAuctionImage(
  file: File,
) {
  const fileExtension =
    getFileExtension(file.name)

  if (
    !ALLOWED_IMAGE_TYPES.has(
      file.type,
    )
  ) {
    throw new Error(
      'La fotografía debe ser JPG, JPEG, PNG o WEBP.',
    )
  }

  if (
    !ALLOWED_IMAGE_EXTENSIONS.has(
      fileExtension,
    )
  ) {
    throw new Error(
      'La extensión del archivo debe ser JPG, JPEG, PNG o WEBP.',
    )
  }

  if (file.size === 0) {
    throw new Error(
      'La fotografía seleccionada está vacía.',
    )
  }

  if (
    file.size >
    MAXIMUM_IMAGE_SIZE
  ) {
    throw new Error(
      'La fotografía no debe superar los 5 MB.',
    )
  }

  if (!file.name.trim()) {
    throw new Error(
      'La fotografía debe tener un nombre de archivo válido.',
    )
  }
}

export async function uploadAuctionImage(
  auctionId: string,
  file: File,
): Promise<AuctionImageUploadResult> {
  validateAuctionImage(file)

  const safeAuctionId =
    sanitizeAuctionId(auctionId)

  if (!safeAuctionId) {
    throw new Error(
      'El identificador de la subasta no es válido.',
    )
  }

  const safeFileName =
    sanitizeFileName(file.name)

  const uniqueFilePrefix =
    createUniqueFilePrefix()

  const imageStoragePath = [
    'auction-assets',
    safeAuctionId,
    'cover',
    `${uniqueFilePrefix}-${safeFileName}`,
  ].join('/')

  const imageReference = ref(
    storage,
    imageStoragePath,
  )

  const uploadedSnapshot =
    await uploadBytes(
      imageReference,
      file,
      {
        contentType: file.type,

        customMetadata: {
          auctionId:
            safeAuctionId,

          source:
            'QROMA_EXCHANGE_AUCTION',

          originalFileName:
            file.name,
        },
      },
    )

  const imageUrl =
    await getDownloadURL(
      uploadedSnapshot.ref,
    )

  return {
    imageUrl,

    imageStoragePath,

    imageFileName:
      file.name,

    imageContentType:
      file.type,

    imageUploadedAt:
      new Date().toISOString(),
  }
}

export async function removeAuctionImage(
  imageStoragePath: string,
) {
  const normalizedStoragePath =
    imageStoragePath.trim()

  if (!normalizedStoragePath) {
    return
  }

  if (
    !normalizedStoragePath.startsWith(
      'auction-assets/',
    )
  ) {
    throw new Error(
      'La ruta de la fotografía no pertenece al almacenamiento de subastas.',
    )
  }

  const imageReference = ref(
    storage,
    normalizedStoragePath,
  )

  await deleteObject(
    imageReference,
  )
}
