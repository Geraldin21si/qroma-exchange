import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import {
  db,
  ensureFirebaseSession,
} from '../config/firebase'
import type { InventoryAsset } from '../types/inventory'
import type {
  ImportIssue,
  InventoryImportResult,
} from '../types/inventoryImport'

const INVENTORY_COLLECTION = 'inventoryAssets'
const IMPORTS_COLLECTION = 'inventoryImports'

export interface InventoryImportRecord {
  id: string
  fileName: string
  processedAt: string
  importedAt: unknown
  totalRows: number
  validRows: number
  observedRows: number
  rejectedRows: number
  emptyImeiCount: number
  duplicateImeiCount: number
  importedAssetCount: number
  status: 'COMPLETED' | 'COMPLETED_WITH_WARNINGS'
  issues: ImportIssue[]
}

export async function getInventoryAssets(): Promise<
  InventoryAsset[]
> {
  await ensureFirebaseSession()

  const snapshot = await getDocs(
    collection(db, INVENTORY_COLLECTION),
  )

  return snapshot.docs.map((documentSnapshot) => {
    return documentSnapshot.data() as InventoryAsset
  })
}

export async function saveInventoryAsset(
  asset: InventoryAsset,
): Promise<void> {
  await ensureFirebaseSession()

  await setDoc(
    doc(db, INVENTORY_COLLECTION, asset.id),
    asset,
    {
      merge: true,
    },
  )
}

export async function seedInventoryAssets(
  assets: InventoryAsset[],
): Promise<void> {
  await ensureFirebaseSession()

  const batch = writeBatch(db)

  assets.forEach((asset) => {
    const reference = doc(
      db,
      INVENTORY_COLLECTION,
      asset.id,
    )

    batch.set(
      reference,
      {
        ...asset,
        updatedAt: serverTimestamp(),
      },
      {
        merge: true,
      },
    )
  })

  await batch.commit()
}

export async function importInventoryAssets(
  result: InventoryImportResult,
): Promise<{
  importId: string
  importedAssetCount: number
}> {
  await ensureFirebaseSession()

  const importableRows = result.rows.filter(
    (row) => row.canImport,
  )

  const importId = `IMP-${Date.now()}`
  const batch = writeBatch(db)

  importableRows.forEach((row) => {
    const assetReference = doc(
      db,
      INVENTORY_COLLECTION,
      row.asset.id,
    )

    batch.set(
      assetReference,
      {
        ...row.asset,
        importId,
        sourceFileName: result.fileName,
        updatedAt: serverTimestamp(),
      },
      {
        merge: true,
      },
    )
  })

  const importReference = doc(
    db,
    IMPORTS_COLLECTION,
    importId,
  )

  const importRecord: Omit<
    InventoryImportRecord,
    'importedAt'
  > & {
    importedAt: ReturnType<typeof serverTimestamp>
  } = {
    id: importId,
    fileName: result.fileName,
    processedAt: result.processedAt,
    importedAt: serverTimestamp(),
    totalRows: result.totalRows,
    validRows: result.validRows,
    observedRows: result.observedRows,
    rejectedRows: result.rejectedRows,
    emptyImeiCount: result.emptyImeiCount,
    duplicateImeiCount: result.duplicateImeiCount,
    importedAssetCount: importableRows.length,
    status:
      result.observedRows > 0 ||
      result.rejectedRows > 0
        ? 'COMPLETED_WITH_WARNINGS'
        : 'COMPLETED',
    issues: result.issues.slice(0, 100),
  }

  batch.set(importReference, importRecord)

  await batch.commit()

  return {
    importId,
    importedAssetCount: importableRows.length,
  }
}
