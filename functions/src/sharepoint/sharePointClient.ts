import { defineString } from 'firebase-functions/params'
import { GraphError, graphFetch, graphJson } from '../microsoftGraph'

/*
 * URL completa del sitio, por ejemplo:
 *   https://qroma.sharepoint.com/sites/QromaExchange
 */
export const SHAREPOINT_SITE_URL = defineString('SHAREPOINT_SITE_URL')

/*
 * Carpeta raíz dentro de la biblioteca "Documentos" del sitio.
 */
export const SHAREPOINT_ROOT_FOLDER = defineString('SHAREPOINT_ROOT_FOLDER', {
  default: 'Qroma Exchange',
})

export type ColumnType = 'text' | 'note' | 'number' | 'dateTime'

export interface ColumnDefinition {
  name: string
  displayName: string
  type: ColumnType
  indexed?: boolean
}

export interface UploadedFile {
  id: string
  webUrl: string
  name: string
}

let cachedSiteId: string | null = null
let cachedDriveId: string | null = null
const cachedListIds = new Map<string, string>()

export async function getSiteId(): Promise<string> {
  if (cachedSiteId) return cachedSiteId

  const siteUrl = new URL(SHAREPOINT_SITE_URL.value())
  const sitePath = siteUrl.pathname.replace(/\/+$/, '')

  const site = await graphJson<{ id: string }>(
    `/sites/${siteUrl.hostname}:${sitePath}`,
  )

  cachedSiteId = site.id
  return site.id
}

async function getDriveId(): Promise<string> {
  if (cachedDriveId) return cachedDriveId

  const drive = await graphJson<{ id: string }>(
    `/sites/${await getSiteId()}/drive`,
  )

  cachedDriveId = drive.id
  return drive.id
}

/*
 * SharePoint no admite ciertos caracteres en nombres de archivo o
 * carpeta. Se reemplazan para evitar errores al subir.
 */
export function sanitizeSharePointName(value: string): string {
  return value
    .replace(/["*:<>?/\\|#%~&{}]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 180) || 'archivo'
}

function encodeDrivePath(segments: string[]): string {
  return segments
    .map((segment) => encodeURIComponent(sanitizeSharePointName(segment)))
    .join('/')
}

const SIMPLE_UPLOAD_LIMIT = 4 * 1024 * 1024
const UPLOAD_CHUNK_SIZE = 5 * 320 * 1024

/*
 * Sube (o reemplaza) un archivo en la biblioteca del sitio. Las
 * carpetas intermedias se crean automáticamente.
 */
export async function uploadFile(
  folderSegments: string[],
  fileName: string,
  content: Buffer,
  contentType: string,
): Promise<UploadedFile> {
  const driveId = await getDriveId()
  const itemPath = encodeDrivePath([
    SHAREPOINT_ROOT_FOLDER.value(),
    ...folderSegments,
    fileName,
  ])

  if (content.byteLength <= SIMPLE_UPLOAD_LIMIT) {
    return await graphJson<UploadedFile>(
      `/drives/${driveId}/root:/${itemPath}:/content?@microsoft.graph.conflictBehavior=replace`,
      {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: new Uint8Array(content),
      },
    )
  }

  const session = await graphJson<{ uploadUrl: string }>(
    `/drives/${driveId}/root:/${itemPath}:/createUploadSession`,
    {
      method: 'POST',
      body: JSON.stringify({
        item: { '@microsoft.graph.conflictBehavior': 'replace' },
      }),
    },
  )

  let uploaded: UploadedFile | null = null

  for (let start = 0; start < content.byteLength; start += UPLOAD_CHUNK_SIZE) {
    const end = Math.min(start + UPLOAD_CHUNK_SIZE, content.byteLength)

    // La URL de la sesión ya está autorizada; no se envía el token.
    const response = await graphFetch(session.uploadUrl, {
      method: 'PUT',
      authenticate: false,
      headers: {
        'Content-Length': String(end - start),
        'Content-Range': `bytes ${start}-${end - 1}/${content.byteLength}`,
      },
      body: new Uint8Array(content.subarray(start, end)),
    })

    if (response.status === 200 || response.status === 201) {
      uploaded = await response.json() as UploadedFile
    }
  }

  if (!uploaded) {
    throw new Error(`La carga de ${fileName} a SharePoint no finalizó.`)
  }

  return uploaded
}

export async function deleteFile(driveItemId: string): Promise<void> {
  try {
    await graphFetch(`/drives/${await getDriveId()}/items/${driveItemId}`, {
      method: 'DELETE',
    })
  } catch (error) {
    if (!(error instanceof GraphError && error.status === 404)) throw error
  }
}

/*
 * Obtiene la lista por nombre y la crea si no existe. También agrega
 * las columnas que falten, de modo que el esquema pueda crecer.
 */
export async function ensureList(
  displayName: string,
  columns: ColumnDefinition[],
): Promise<string> {
  const cached = cachedListIds.get(displayName)
  if (cached) return cached

  const siteId = await getSiteId()
  const escapedName = displayName.replace(/'/g, "''")

  const existing = await graphJson<{ value: Array<{ id: string }> }>(
    `/sites/${siteId}/lists?$select=id,displayName&$filter=displayName eq '${encodeURIComponent(escapedName)}'`,
  )

  let listId = existing.value[0]?.id

  if (!listId) {
    const created = await graphJson<{ id: string }>(
      `/sites/${siteId}/lists`,
      {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          list: { template: 'genericList' },
          columns: columns.map(toGraphColumn),
        }),
      },
    )

    listId = created.id
  } else {
    const currentColumns = await graphJson<{ value: Array<{ name: string }> }>(
      `/sites/${siteId}/lists/${listId}/columns?$select=name`,
    )
    const currentNames = new Set(currentColumns.value.map((column) => column.name))

    for (const column of columns) {
      if (!currentNames.has(column.name)) {
        await graphJson(`/sites/${siteId}/lists/${listId}/columns`, {
          method: 'POST',
          body: JSON.stringify(toGraphColumn(column)),
        })
      }
    }
  }

  cachedListIds.set(displayName, listId)
  return listId
}

function toGraphColumn(column: ColumnDefinition) {
  const base = {
    name: column.name,
    displayName: column.displayName,
    indexed: column.indexed ?? false,
  }

  switch (column.type) {
    case 'number':
      return { ...base, number: {} }
    case 'dateTime':
      return { ...base, dateTime: { format: 'dateTime' } }
    case 'note':
      return {
        ...base,
        text: { allowMultipleLines: true, textType: 'plain', linesForEditing: 6 },
      }
    default:
      return { ...base, text: {} }
  }
}

async function findItemIdByRecordId(
  listId: string,
  recordId: string,
): Promise<string | undefined> {
  const siteId = await getSiteId()
  const escaped = recordId.replace(/'/g, "''")

  const result = await graphJson<{ value: Array<{ id: string }> }>(
    `/sites/${siteId}/lists/${listId}/items?$select=id&$filter=fields/IdRegistro eq '${encodeURIComponent(escaped)}'`,
    { headers: { Prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly' } },
  )

  return result.value[0]?.id
}

/*
 * Crea o actualiza el elemento de lista asociado a un registro.
 * knownItemId es el id guardado en la sincronización anterior.
 */
export async function upsertListItem(
  listId: string,
  recordId: string,
  fields: Record<string, string | number | null>,
  knownItemId?: string,
): Promise<string> {
  const siteId = await getSiteId()
  const cleanFields = Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== null && value !== ''),
  )

  const itemId = knownItemId ?? await findItemIdByRecordId(listId, recordId)

  if (itemId) {
    try {
      await graphJson(`/sites/${siteId}/lists/${listId}/items/${itemId}/fields`, {
        method: 'PATCH',
        body: JSON.stringify(cleanFields),
      })

      return itemId
    } catch (error) {
      // Si alguien eliminó el elemento en SharePoint, se vuelve a crear.
      if (!(error instanceof GraphError && error.status === 404)) {
        throw error
      }
    }
  }

  const created = await graphJson<{ id: string }>(
    `/sites/${siteId}/lists/${listId}/items`,
    {
      method: 'POST',
      body: JSON.stringify({ fields: cleanFields }),
    },
  )

  return created.id
}
