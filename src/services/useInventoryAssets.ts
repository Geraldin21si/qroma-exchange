import {
  useCallback,
  useEffect,
  useState,
} from 'react'
import { DEMO_INVENTORY } from '../data/demoInventory'
import type { InventoryAsset } from '../types/inventory'
import {
  getInventoryAssets,
  seedInventoryAssets,
} from './inventoryService'

interface UseInventoryAssetsResult {
  assets: InventoryAsset[]
  isLoading: boolean
  isSynchronizing: boolean
  error: string
  refreshInventory: () => Promise<void>
  synchronizeInventory: () => Promise<void>
}

export function useInventoryAssets():
  UseInventoryAssetsResult {
  const [assets, setAssets] = useState<InventoryAsset[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSynchronizing, setIsSynchronizing] =
    useState(false)
  const [error, setError] = useState('')

  const loadInventory = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      let storedAssets = await getInventoryAssets()

      if (storedAssets.length === 0) {
        await seedInventoryAssets(DEMO_INVENTORY)
        storedAssets = await getInventoryAssets()
      }

      const sortedAssets = [...storedAssets].sort(
        (firstAsset, secondAsset) =>
          firstAsset.id.localeCompare(secondAsset.id),
      )

      setAssets(sortedAssets)
    } catch (requestError) {
      console.error(
        'No se pudo cargar el inventario:',
        requestError,
      )

      setError(
        'No se pudo consultar Firestore. Se mostrarán temporalmente los datos locales de demostración.',
      )

      setAssets(DEMO_INVENTORY)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const synchronizeInventory = useCallback(async () => {
    setIsSynchronizing(true)
    setError('')

    try {
      await seedInventoryAssets(DEMO_INVENTORY)
      await loadInventory()
    } catch (requestError) {
      console.error(
        'No se pudo sincronizar el inventario:',
        requestError,
      )

      setError(
        'No se pudo sincronizar el inventario con Firestore.',
      )
    } finally {
      setIsSynchronizing(false)
    }
  }, [loadInventory])

  useEffect(() => {
    void loadInventory()
  }, [loadInventory])

  return {
    assets,
    isLoading,
    isSynchronizing,
    error,
    refreshInventory: loadInventory,
    synchronizeInventory,
  }
}
