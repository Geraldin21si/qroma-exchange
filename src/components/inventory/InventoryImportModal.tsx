import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  LoaderCircle,
  ShieldAlert,
  X,
} from 'lucide-react'
import type { ChangeEvent } from 'react'
import type { InventoryImportResult } from '../../types/inventoryImport'

interface InventoryImportModalProps {
  result: InventoryImportResult | null
  fileName: string
  isAnalyzing: boolean
  isImporting: boolean
  error: string
  onFileChange: (
    event: ChangeEvent<HTMLInputElement>,
  ) => void
  onConfirm: () => void
  onClose: () => void
}

export function InventoryImportModal({
  result,
  fileName,
  isAnalyzing,
  isImporting,
  error,
  onFileChange,
  onConfirm,
  onClose,
}: InventoryImportModalProps) {
  const importableRows =
    result?.rows.filter((row) => row.canImport).length ??
    0

  return (
    <div className="asset-modal-backdrop">
      <section
        className="inventory-import-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-import-title"
      >
        <div className="asset-modal-heading">
          <div>
            <span>Importación de inventario</span>

            <h2 id="inventory-import-title">
              Analizar archivo Excel
            </h2>
          </div>

          <button
            type="button"
            aria-label="Cerrar importación"
            disabled={isImporting}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </div>

        <div className="import-file-section">
          <div className="import-file-icon">
            <FileSpreadsheet size={31} />
          </div>

          <div>
            <strong>
              Selecciona una copia descargada desde SharePoint
            </strong>

            <p>
              Se analizarán las hojas ExComm y Gerentes. El
              archivo original almacenado en SharePoint no será
              modificado.
            </p>
          </div>
        </div>

        <label className="import-file-selector">
          <FileSpreadsheet size={19} />

          <span>
            {fileName || 'Seleccionar archivo .xlsx'}
          </span>

          <input
            type="file"
            accept=".xlsx"
            disabled={isAnalyzing || isImporting}
            onChange={onFileChange}
          />
        </label>

        {isAnalyzing && (
          <div className="import-processing">
            <LoaderCircle
              className="loading-spinner"
              size={23}
            />

            <div>
              <strong>Analizando el archivo</strong>

              <span>
                Validando hojas, filas, IMEI y
                valorizaciones…
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="import-error">
            <ShieldAlert size={20} />

            <div>
              <strong>No se pudo analizar el archivo</strong>
              <span>{error}</span>
            </div>
          </div>
        )}

        {result && !isAnalyzing && (
          <>
            <div className="import-summary-grid">
              <article>
                <strong>{result.totalRows}</strong>
                <span>Filas detectadas</span>
              </article>

              <article className="success">
                <strong>{result.validRows}</strong>
                <span>Registros válidos</span>
              </article>

              <article className="warning">
                <strong>{result.observedRows}</strong>
                <span>Con observaciones</span>
              </article>

              <article className="danger">
                <strong>{result.rejectedRows}</strong>
                <span>Rechazados</span>
              </article>

              <article>
                <strong>{result.emptyImeiCount}</strong>
                <span>IMEI vacíos</span>
              </article>

              <article>
                <strong>{result.duplicateImeiCount}</strong>
                <span>IMEI repetidos</span>
              </article>
            </div>

            <div className="import-result-message">
              {result.rejectedRows === 0 ? (
                <CheckCircle2 size={20} />
              ) : (
                <AlertTriangle size={20} />
              )}

              <div>
                <strong>
                  {importableRows} registros pueden
                  importarse
                </strong>

                <span>
                  Los registros observados se almacenarán con
                  su motivo de validación. Las filas rechazadas
                  no se escribirán en Firestore.
                </span>
              </div>
            </div>

            <div className="import-issues">
              <div className="import-issues-heading">
                <strong>Observaciones detectadas</strong>

                <span>
                  Se muestran hasta 20 incidencias
                </span>
              </div>

              {result.issues.length === 0 ? (
                <div className="import-no-issues">
                  <CheckCircle2 size={19} />
                  No se encontraron observaciones.
                </div>
              ) : (
                <div className="import-issues-list">
                  {result.issues
                    .slice(0, 20)
                    .map((issue, index) => (
                      <div
                        className="import-issue-item"
                        key={`${issue.sheetName}-${issue.rowNumber}-${index}`}
                      >
                        <span
                          className={
                            issue.severity === 'ERROR'
                              ? 'status-chip danger'
                              : 'status-chip warning'
                          }
                        >
                          {issue.severity === 'ERROR'
                            ? 'Error'
                            : 'Aviso'}
                        </span>

                        <div>
                          <strong>
                            {issue.sheetName}, fila{' '}
                            {issue.rowNumber || 'general'}
                          </strong>

                          <span>{issue.message}</span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </>
        )}

        <div className="asset-modal-actions">
          <button
            className="secondary-action-button"
            type="button"
            disabled={isImporting}
            onClick={onClose}
          >
            Cancelar
          </button>

          <button
            className="primary-button"
            type="button"
            disabled={
              !result ||
              isAnalyzing ||
              isImporting ||
              importableRows === 0
            }
            onClick={onConfirm}
          >
            {isImporting ? (
              <>
                <LoaderCircle
                  className="loading-spinner"
                  size={18}
                />
                Importando…
              </>
            ) : (
              <>
                <FileSpreadsheet size={18} />
                Confirmar importación
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  )
}
