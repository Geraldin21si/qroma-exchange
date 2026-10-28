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

const INVENTORY_COLLECTION = 'inventoryAssets'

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
