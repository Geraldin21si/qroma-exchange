import {
  useState,
  type ChangeEvent,
} from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { parseInventoryWorkbook } from '../../services/excelInventoryImportService'
import { importInventoryAssets } from '../../services/inventoryService'
import type { InventoryImportResult } from '../../types/inventoryImport'
import { InventoryImportModal } from './InventoryImportModal'

interface InventoryImportButtonProps {
  onImported: () => Promise<void>
  onMessage: (message: string) => void
}

export function InventoryImportButton({
  onImported,
  onMessage,
}: InventoryImportButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [fileName, setFileName] = useState('')
  const [result, setResult] =
    useState<InventoryImportResult | null>(null)
  const [isAnalyzing, setIsAnalyzing] =
    useState(false)
  const [isImporting, setIsImporting] =
    useState(false)
  const [error, setError] = useState('')

  const resetImport = () => {
    setFileName('')
    setResult(null)
    setError('')
    setIsAnalyzing(false)
    setIsImporting(false)
  }

  const handleOpen = () => {
    resetImport()
    setIsOpen(true)
  }

  const handleClose = () => {
    if (isImporting) {
      return
    }

    setIsOpen(false)
    resetImport()
  }

  const handleFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile =
      event.target.files?.[0]

    event.target.value = ''

    if (!selectedFile) {
      return
    }

    const isExcelFile =
      selectedFile.name
        .toLowerCase()
        .endsWith('.xlsx')

    if (!isExcelFile) {
      setFileName(selectedFile.name)
      setResult(null)
      setError(
        'Selecciona un archivo con extensión .xlsx.',
      )
      return
    }

    setFileName(selectedFile.name)
    setResult(null)
    setError('')
    setIsAnalyzing(true)

    try {
      const parsedResult =
        await parseInventoryWorkbook(selectedFile)

      setResult(parsedResult)
    } catch (requestError) {
      console.error(
        'No se pudo analizar el Excel:',
        requestError,
      )

      setError(
        'No se pudo analizar el archivo. Comprueba que sea un libro .xlsx válido y que contenga las hojas ExComm y Gerentes.',
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleConfirm = async () => {
    if (!result) {
      return
    }

    setIsImporting(true)
    setError('')

    try {
      const importResponse =
        await importInventoryAssets(result)

      await onImported()

      onMessage(
        `Importación ${importResponse.importId} completada. Se guardaron ${importResponse.importedAssetCount} activos en Firestore.`,
      )

      setIsOpen(false)
      resetImport()
    } catch (requestError) {
      console.error(
        'No se pudo confirmar la importación:',
        requestError,
      )

      setError(
        'No se pudieron guardar los registros en Firestore. Revisa la conexión y las reglas de seguridad.',
      )
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <>
      <button
        className="secondary-action-button"
        type="button"
        onClick={handleOpen}
      >
        <FileSpreadsheet size={18} />
        Importar Excel
      </button>

      {isOpen && (
        <InventoryImportModal
          result={result}
          fileName={fileName}
          isAnalyzing={isAnalyzing}
          isImporting={isImporting}
          error={error}
          onFileChange={handleFileChange}
          onConfirm={() => {
            void handleConfirm()
          }}
          onClose={handleClose}
        />
      )}
    </>
  )
}
