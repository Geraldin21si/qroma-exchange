import { getFirestore } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { onDocumentWritten } from 'firebase-functions/v2/firestore'
import { onRequest } from 'firebase-functions/v2/https'
import {
  MICROSOFT_CLIENT_ID,
  MICROSOFT_CLIENT_SECRET,
  MICROSOFT_TENANT_ID,
} from '../microsoftGraph'
import { onlyWritebackFieldsChanged, syncRecord } from './recordSync'
import {
  SYNCED_COLLECTIONS,
  type SyncedCollection,
  isSyncedCollection,
} from './syncConfig'

const REGION = 'southamerica-west1'
const SECRETS = [MICROSOFT_TENANT_ID, MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET]

/*
 * Los eventos se reintentan automáticamente si SharePoint no responde.
 * Pasadas 24 horas se descartan para no reintentar indefinidamente un
 * error de configuración; la función de carga masiva los recupera.
 */
const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000

function createSyncTrigger(collection: SyncedCollection) {
  return onDocumentWritten(
    {
      document: `${collection}/{recordId}`,
      region: REGION,
      secrets: SECRETS,
      retry: true,
      maxInstances: 5,
      memory: '512MiB',
      timeoutSeconds: 300,
    },
    async (event) => {
      const eventAge = Date.now() - Date.parse(event.time)

      if (eventAge > MAX_EVENT_AGE_MS) {
        logger.warn(`Evento descartado por antigüedad: ${collection}/${event.params.recordId}`)
        return
      }

      if (onlyWritebackFieldsChanged(
        event.data?.before.data(),
        event.data?.after.data(),
      )) {
        return
      }

      await syncRecord(collection, event.params.recordId)
    },
  )
}

export const syncInventoryAssetsToSharePoint = createSyncTrigger('inventoryAssets')
export const syncInventoryImportsToSharePoint = createSyncTrigger('inventoryImports')
export const syncAuctionsToSharePoint = createSyncTrigger('auctions')
export const syncBidsToSharePoint = createSyncTrigger('bids')
export const syncPurchasesToSharePoint = createSyncTrigger('purchases')
export const syncPaymentsToSharePoint = createSyncTrigger('payments')
export const syncInvoicesToSharePoint = createSyncTrigger('invoices')
export const syncDeliveriesToSharePoint = createSyncTrigger('deliveries')
export const syncGeneratedDocumentsToSharePoint = createSyncTrigger('generatedDocuments')
export const syncAuditLogsToSharePoint = createSyncTrigger('auditLogs')

/*
 * Carga inicial: copia a SharePoint todo lo registrado antes de activar
 * la sincronización. Es privada (requiere identidad de Google Cloud con
 * permiso de invocación) y se puede repetir sin crear duplicados.
 *
 *   POST ...?collection=invoices      solo una colección
 *   POST ...?onlyFailed=true          solo los que fallaron antes
 */
export const backfillSharePoint = onRequest(
  {
    region: REGION,
    secrets: SECRETS,
    invoker: 'private',
    memory: '1GiB',
    timeoutSeconds: 3600,
  },
  async (request, response) => {
    if (request.method !== 'POST') {
      response.status(405).json({ error: 'Usa POST.' })
      return
    }

    const requestedCollection = String(request.query.collection ?? '')
    const onlyFailed = request.query.onlyFailed === 'true'

    if (requestedCollection && !isSyncedCollection(requestedCollection)) {
      response.status(400).json({
        error: `Colección no válida. Opciones: ${Object.keys(SYNCED_COLLECTIONS).join(', ')}`,
      })
      return
    }

    const collections = requestedCollection
      ? [requestedCollection as SyncedCollection]
      : Object.keys(SYNCED_COLLECTIONS) as SyncedCollection[]

    const db = getFirestore()
    const summary: Record<string, { synced: number, deleted: number, skipped: number, failed: number, errors: string[] }> = {}

    for (const collection of collections) {
      const result = { synced: 0, deleted: 0, skipped: 0, failed: 0, errors: [] as string[] }
      summary[collection] = result

      let recordIds: string[]

      if (onlyFailed) {
        const failed = await db.collection('sharePointSync')
          .where('collection', '==', collection)
          .where('status', '==', 'FAILED')
          .get()
        recordIds = failed.docs.map((doc) => String(doc.data().recordId))
      } else {
        const references = await db.collection(collection).listDocuments()
        recordIds = references.map((reference) => reference.id)
      }

      for (const recordId of recordIds) {
        try {
          const status = await syncRecord(collection, recordId)
          if (status === 'SYNCED') result.synced++
          else if (status === 'MARKED_DELETED') result.deleted++
          else result.skipped++
        } catch (error) {
          result.failed++
          if (result.errors.length < 20) {
            result.errors.push(`${recordId}: ${error instanceof Error ? error.message : String(error)}`)
          }
        }
      }

      logger.info(`Carga a SharePoint de ${collection}`, result)
    }

    response.json({ ok: true, summary })
  },
)
