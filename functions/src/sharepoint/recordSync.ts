import { createHash } from 'node:crypto'
import { getApps, initializeApp } from 'firebase-admin/app'
import {
  DocumentReference,
  FieldValue,
  GeoPoint,
  Timestamp,
  getFirestore,
} from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { logger } from 'firebase-functions'
import { deleteFile, ensureList, uploadFile, upsertListItem } from './sharePointClient'
import {
  DOCUMENT_TYPE_LABELS,
  LIST_COLUMNS,
  SYNCED_COLLECTIONS,
  type SyncedCollection,
  getFolderForFile,
} from './syncConfig'

if (getApps().length === 0) {
  initializeApp()
}

const db = getFirestore()

/*
 * Colecciones internas de control. Las reglas de Firestore ya bloquean
 * su acceso desde el cliente (regla comodín final).
 */
const SYNC_STATE_COLLECTION = 'sharePointSync'
const FILE_STATE_COLLECTION = 'sharePointFiles'

/*
 * Campos que esta sincronización escribe de vuelta en Firestore. Si un
 * cambio solo toca estos campos, no se vuelve a sincronizar.
 */
export const SHAREPOINT_WRITEBACK_FIELDS = [
  'sharePointFileName',
  'sharePointDocumentId',
  'sharePointWebUrl',
]

const WRITEBACK_COLLECTIONS: SyncedCollection[] = ['invoices', 'generatedDocuments']

const MAX_JSON_LENGTH = 60_000

type PlainValue =
  | string
  | number
  | boolean
  | null
  | PlainValue[]
  | { [key: string]: PlainValue }

type PlainRecord = { [key: string]: PlainValue }

interface SyncedFile {
  storagePath: string
  fieldName: string
  driveItemId: string
  webUrl: string
  fileName: string
}

/*
 * Convierte tipos propios de Firestore (Timestamp, referencias, etc.)
 * en valores JSON simples.
 */
function toPlain(value: unknown): PlainValue {
  if (value === null || value === undefined) return null
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (value instanceof Date) return value.toISOString()
  if (value instanceof DocumentReference) return value.path
  if (value instanceof GeoPoint) return `${value.latitude},${value.longitude}`
  if (Array.isArray(value)) return value.map(toPlain)

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([key, item]) => [key, toPlain(item)]),
    )
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }

  return String(value)
}

/*
 * Los enlaces de descarga de Firebase llevan un token de acceso. No se
 * copian a SharePoint: el archivo ya queda en la biblioteca.
 */
function redactPrivateLinks(value: PlainValue): PlainValue {
  if (typeof value === 'string') {
    return /[?&]token=/.test(value) ? '[enlace privado de Firebase omitido]' : value
  }
  if (Array.isArray(value)) return value.map(redactPrivateLinks)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, redactPrivateLinks(item)]),
    )
  }
  return value
}

function stableStringify(value: PlainValue): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

/*
 * true cuando el único cambio entre dos versiones son los campos que
 * esta misma sincronización escribe (evita bucles).
 */
export function onlyWritebackFieldsChanged(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
): boolean {
  if (!before || !after) return false

  const strip = (record: Record<string, unknown>) => {
    const copy = { ...record }
    for (const field of SHAREPOINT_WRITEBACK_FIELDS) delete copy[field]
    return stableStringify(toPlain(copy))
  }

  return strip(before) === strip(after)
}

function readText(record: PlainRecord, ...fieldNames: string[]): string | null {
  for (const fieldName of fieldNames) {
    const value = record[fieldName]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function readNumber(record: PlainRecord, ...fieldNames: string[]): number | null {
  for (const fieldName of fieldNames) {
    const value = record[fieldName]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return null
}

function readDate(record: PlainRecord, ...fieldNames: string[]): string | null {
  const text = readText(record, ...fieldNames)
  if (!text) return null
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function getRecordYear(record: PlainRecord): string {
  const date = readDate(
    record,
    'issueDate', 'issuedAt', 'generatedAt', 'reportedAt', 'completedAt',
    'deliveredAt', 'registeredAt', 'createdAt',
  )
  return (date ? new Date(date) : new Date()).getFullYear().toString()
}

function findStoragePaths(record: PlainRecord): Array<{ fieldName: string, path: string }> {
  return Object.entries(record)
    .filter(([key, value]) =>
      /storagePath$/i.test(key) &&
      typeof value === 'string' &&
      value.trim() !== '' &&
      !value.includes('://'))
    .map(([fieldName, value]) => ({ fieldName, path: (value as string).trim() }))
}

function buildFileName(
  collection: SyncedCollection,
  recordId: string,
  record: PlainRecord,
  storagePath: string,
): string {
  const baseName = storagePath.split('/').pop() ?? 'archivo'

  if (collection === 'generatedDocuments') {
    return readText(record, 'fileName') ?? baseName
  }

  const documentType = readText(record, 'documentType')
  const label = documentType ? DOCUMENT_TYPE_LABELS[documentType] : undefined
  const number = readText(record, 'invoiceNumber', 'documentNumber', 'assetCode') ?? recordId

  // Las cargas de facturas llevan un UUID de 36 caracteres al inicio.
  const cleanBaseName = baseName.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, '')

  return [label, number, cleanBaseName].filter(Boolean).join('_')
}

/*
 * Copia un archivo de Firebase Storage a la biblioteca de SharePoint.
 * Si ya se copió la misma versión (generation), no se vuelve a subir.
 */
async function syncFile(
  collection: SyncedCollection,
  recordId: string,
  record: PlainRecord,
  fieldName: string,
  storagePath: string,
): Promise<SyncedFile | null> {
  const file = getStorage().bucket().file(storagePath)
  const [exists] = await file.exists()

  if (!exists) {
    logger.warn(`El archivo ${storagePath} de ${collection}/${recordId} no existe en Storage.`)
    return null
  }

  const [metadata] = await file.getMetadata()
  const generation = String(metadata.generation ?? '')

  const stateRef = db
    .collection(FILE_STATE_COLLECTION)
    .doc(createHash('sha1').update(storagePath).digest('hex'))

  const state = (await stateRef.get()).data()

  const fileName = buildFileName(collection, recordId, record, storagePath)
  const folder = getFolderForFile(collection, fieldName, record, getRecordYear(record))
  const sharePointPath = [...folder, fileName].join('/')

  if (
    state?.generation === generation &&
    state.sharePointPath === sharePointPath &&
    state.driveItemId &&
    state.webUrl
  ) {
    return {
      storagePath,
      fieldName,
      driveItemId: state.driveItemId,
      webUrl: state.webUrl,
      fileName: state.fileName,
    }
  }

  const [content] = await file.download()

  const uploaded = await uploadFile(
    folder,
    fileName,
    content,
    metadata.contentType ?? 'application/octet-stream',
  )

  await stateRef.set({
    storagePath,
    generation,
    collection,
    recordId,
    fieldName,
    driveItemId: uploaded.id,
    webUrl: uploaded.webUrl,
    fileName: uploaded.name,
    sharePointPath,
    syncedAt: new Date().toISOString(),
  })

  /*
   * Si el archivo cambió de carpeta o de nombre (por ejemplo, al
   * registrarse que era boleta y no factura), se elimina la copia
   * anterior para no dejar duplicados.
   */
  if (state?.driveItemId && state.driveItemId !== uploaded.id) {
    await deleteFile(state.driveItemId).catch((error) => {
      logger.warn(`No se pudo eliminar la copia anterior de ${storagePath}.`, error)
    })
  }

  return {
    storagePath,
    fieldName,
    driveItemId: uploaded.id,
    webUrl: uploaded.webUrl,
    fileName: uploaded.name,
  }
}

function buildListFields(
  recordId: string,
  record: PlainRecord,
  files: SyncedFile[],
): Record<string, string | number | null> {
  const documentType = readText(record, 'documentType')
  const json = JSON.stringify(redactPrivateLinks(record), null, 1)

  return {
    Title: readText(record, 'documentNumber', 'invoiceNumber', 'assetCode', 'title', 'assetName', 'name') ?? recordId,
    IdRegistro: recordId,
    Estado: readText(record, 'status'),
    TipoDocumento: documentType ? DOCUMENT_TYPE_LABELS[documentType] ?? documentType : null,
    NumeroDocumento: readText(record, 'invoiceNumber', 'documentNumber'),
    Colaborador: readText(
      record,
      'buyerDisplayName', 'bidderDisplayName', 'recipientName', 'userDisplayName',
      'performedByDisplayName', 'actorDisplayName', 'displayName', 'assignedTo',
    ),
    Correo: readText(record, 'buyerEmail', 'bidderEmail', 'userEmail', 'actorEmail', 'email'),
    Activo: readText(record, 'assetName', 'name', 'title', 'description'),
    CodigoActivo: readText(record, 'assetCode', 'code', 'serialNumber'),
    Monto: readNumber(
      record,
      'amount', 'bidAmount', 'winningAmount', 'totalAmount', 'reportedAmount',
      'expectedAmount', 'currentPrice', 'startingPrice', 'referencePrice', 'bookValue',
    ),
    Moneda: readText(record, 'currency'),
    IdCompra: readText(record, 'purchaseId'),
    IdSubasta: readText(record, 'auctionId'),
    FechaRegistro: readDate(record, 'createdAt', 'registeredAt', 'importedAt', 'reportedAt'),
    FechaActualizacion: readDate(record, 'updatedAt') ?? new Date().toISOString(),
    ArchivosSharePoint: files.map((file) => `${file.fileName}: ${file.webUrl}`).join('\n') || null,
    DatosCompletos: json.length > MAX_JSON_LENGTH
      ? `${json.slice(0, MAX_JSON_LENGTH)}\n… [recortado]`
      : json,
  }
}

/*
 * Replica un registro de Firestore (y sus archivos) en SharePoint.
 * Siempre lee la versión más reciente del documento, por lo que es
 * seguro llamarla varias veces o fuera de orden.
 */
export async function syncRecord(
  collection: SyncedCollection,
  recordId: string,
): Promise<'SYNCED' | 'MARKED_DELETED' | 'SKIPPED'> {
  const stateRef = db.collection(SYNC_STATE_COLLECTION).doc(`${collection}__${recordId}`)
  const recordRef = db.collection(collection).doc(recordId)

  const [snapshot, stateSnapshot] = await Promise.all([recordRef.get(), stateRef.get()])
  const state = stateSnapshot.data()

  try {
    const listId = await ensureList(SYNCED_COLLECTIONS[collection], LIST_COLUMNS)

    if (!snapshot.exists) {
      if (!state?.listItemId) return 'SKIPPED'

      // El registro no se borra de SharePoint: queda como histórico.
      await upsertListItem(listId, recordId, {
        Estado: 'ELIMINADO_EN_APP',
        FechaActualizacion: new Date().toISOString(),
      }, state.listItemId)

      await stateRef.set({
        status: 'DELETED_IN_APP',
        lastSyncedAt: new Date().toISOString(),
        lastError: FieldValue.delete(),
      }, { merge: true })

      return 'MARKED_DELETED'
    }

    const record = toPlain(snapshot.data()) as PlainRecord

    const files: SyncedFile[] = []
    for (const { fieldName, path } of findStoragePaths(record)) {
      const synced = await syncFile(collection, recordId, record, fieldName, path)
      if (synced) files.push(synced)
    }

    const listItemId = await upsertListItem(
      listId,
      recordId,
      buildListFields(recordId, record, files),
      state?.listItemId,
    )

    // Guarda el enlace del PDF principal en el propio registro.
    const mainFile = files.find((file) =>
      file.fieldName === 'documentStoragePath' || file.fieldName === 'storagePath')

    if (mainFile && WRITEBACK_COLLECTIONS.includes(collection) && (
      record.sharePointWebUrl !== mainFile.webUrl ||
      record.sharePointDocumentId !== mainFile.driveItemId ||
      record.sharePointFileName !== mainFile.fileName
    )) {
      await recordRef.update({
        sharePointFileName: mainFile.fileName,
        sharePointDocumentId: mainFile.driveItemId,
        sharePointWebUrl: mainFile.webUrl,
      })
    }

    await stateRef.set({
      collection,
      recordId,
      listId,
      listItemId,
      status: 'SYNCED',
      fileCount: files.length,
      lastSyncedAt: new Date().toISOString(),
      lastError: FieldValue.delete(),
    }, { merge: true })

    return 'SYNCED'
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error desconocido'

    logger.error(`No se pudo sincronizar ${collection}/${recordId} con SharePoint.`, error)

    await stateRef.set({
      collection,
      recordId,
      status: 'FAILED',
      lastError: message.slice(0, 1000),
      lastAttemptAt: new Date().toISOString(),
    }, { merge: true })

    throw error
  }
}
