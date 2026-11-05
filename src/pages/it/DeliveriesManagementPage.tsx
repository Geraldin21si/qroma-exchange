import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  FileCheck2,
  FileText,
  LoaderCircle,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Truck,
  Upload,
  X,
} from 'lucide-react'

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import {
  completeDelivery,
  getDeliveries,
  scheduleDelivery,
} from '../../services/deliveryService'
import { getPurchases } from '../../services/purchaseService'
import { useAuth } from '../../store/AuthContext'
import type {
  Delivery,
  Purchase,
} from '../../types/purchase'

function toDateTimeLocal(date: Date) {
  const offset = date.getTimezoneOffset()

  const localDate = new Date(
    date.getTime() - offset * 60_000,
  )

  return localDate.toISOString().slice(0, 16)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function formatDate(value?: string) {
  if (!value) {
    return 'Sin información'
  }

  return new Date(value).toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

export function DeliveriesManagementPage() {
  const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [purchases, setPurchases] = useState<
    Purchase[]
  >([])

  const [deliveries, setDeliveries] = useState<
    Delivery[]
  >([])

  const [
    purchaseToSchedule,
    setPurchaseToSchedule,
  ] = useState<Purchase | null>(null)

  const [
    deliveryToComplete,
    setDeliveryToComplete,
  ] = useState<Delivery | null>(null)

  const [scheduledAt, setScheduledAt] =
    useState(() =>
      toDateTimeLocal(
        new Date(Date.now() + 60 * 60_000),
      ),
    )

const [
  deliveryLocation,
  setDeliveryLocation,
] = useState('')


  const [
    deliveryInstructions,
    setDeliveryInstructions,
  ] = useState(
    'Presentar documento de identidad y confirmar la recepción en Qroma Exchange.',
  )

  const [
    evidenceFileName,
    setEvidenceFileName,
  ] = useState('')

  const [
    evidenceSharePointDocumentId,
    setEvidenceSharePointDocumentId,
  ] = useState('')

  const [
    evidenceSharePointUrl,
    setEvidenceSharePointUrl,
  ] = useState('')

  const [
    completionObservation,
    setCompletionObservation,
  ] = useState('')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isProcessing, setIsProcessing] =
    useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const [
        storedPurchases,
        storedDeliveries,
      ] = await Promise.all([
        getPurchases(),
        getDeliveries(),
      ])

      setPurchases(storedPurchases)
      setDeliveries(storedDeliveries)

      setDeliveryToComplete(
        (currentDelivery) => {
          if (!currentDelivery) {
            return null
          }

          return (
            storedDeliveries.find(
              (delivery) =>
                delivery.id ===
                currentDelivery.id,
            ) ?? null
          )
        },
      )
    } catch (requestError) {
      console.error(
        'No se pudieron cargar las entregas:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudieron consultar las entregas.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const purchasesReadyForDelivery =
    useMemo(() => {
      const purchasesWithDelivery = new Set(
        deliveries.map(
          (delivery) => delivery.purchaseId,
        ),
      )

      return purchases.filter(
        (purchase) =>
          purchase.status ===
            'INVOICE_AVAILABLE' &&
          Boolean(purchase.invoiceId) &&
          !purchasesWithDelivery.has(
            purchase.id,
          ),
      )
    }, [deliveries, purchases])

  const scheduledDeliveries = useMemo(
    () =>
      deliveries.filter(
        (delivery) =>
          delivery.status === 'SCHEDULED',
      ),
    [deliveries],
  )

  const completedDeliveries = useMemo(
    () =>
      deliveries.filter(
        (delivery) =>
          delivery.status === 'COMPLETED',
      ),
    [deliveries],
  )

  const metrics = useMemo(
    () => ({
      ready: purchasesReadyForDelivery.length,

      scheduled: scheduledDeliveries.length,

      confirmed: scheduledDeliveries.filter(
        (delivery) =>
          delivery.recipientConfirmation,
      ).length,

      completed: completedDeliveries.length,
    }),
    [
      completedDeliveries,
      purchasesReadyForDelivery,
      scheduledDeliveries,
    ],
  )

  const resetScheduleForm = () => {
    setPurchaseToSchedule(null)

    setScheduledAt(
      toDateTimeLocal(
        new Date(Date.now() + 60 * 60_000),
      ),
    )

    setDeliveryLocation('')

    setDeliveryInstructions(
      'Presentar documento de identidad y confirmar la recepción en Qroma Exchange.',
    )

    setError('')
  }

  const resetCompletionForm = () => {
    setDeliveryToComplete(null)
    setEvidenceFileName('')
    setEvidenceSharePointDocumentId('')
    setEvidenceSharePointUrl('')
    setCompletionObservation('')
    setError('')
  }

  const handleScheduleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')

    if (!purchaseToSchedule || !session) {
      setError(
        'La compra o la sesión ya no está disponible.',
      )

      return
    }

    if (!scheduledAt) {
      setError(
        'Selecciona la fecha y hora de entrega.',
      )

      return
    }

    const scheduledDate =
      new Date(scheduledAt)

    if (
      Number.isNaN(
        scheduledDate.getTime(),
      )
    ) {
      setError(
        'La fecha de entrega no es válida.',
      )

      return
    }

    if (
      scheduledDate.getTime() <= Date.now()
    ) {
      setError(
        'La entrega debe programarse para una fecha futura.',
      )

      return
    }

    if (!deliveryLocation.trim()) {
      setError(
        'La ubicación de entrega es obligatoria.',
      )

      return
    }

    setIsProcessing(true)

    try {
      const delivery =
        await scheduleDelivery(
          {
            purchaseId:
              purchaseToSchedule.id,

            scheduledAt:
              scheduledDate.toISOString(),

            deliveryLocation:
              deliveryLocation.trim(),

            deliveryInstructions:
              deliveryInstructions.trim() ||
              undefined,
          },
          session,
        )

      resetScheduleForm()

      setMessage(
        `Entrega ${delivery.id} programada correctamente.`,
      )

      await loadData()
    } catch (requestError) {
      console.error(
        'No se pudo programar la entrega:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo programar la entrega.',
      )
    } finally {
      setIsProcessing(false)
    }
  }

  const handleEvidenceChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]

    if (!file) {
      setEvidenceFileName('')
      return
    }

    const allowedExtensions = [
      '.pdf',
      '.png',
      '.jpg',
      '.jpeg',
    ]

    const normalizedFileName =
      file.name.toLowerCase()

    const isAllowed =
      allowedExtensions.some(
        (extension) =>
          normalizedFileName.endsWith(
            extension,
          ),
      )

    if (!isAllowed) {
      event.target.value = ''
      setEvidenceFileName('')

      setError(
        'La evidencia debe ser PDF, PNG, JPG o JPEG.',
      )

      return
    }

    if (file.size > 10 * 1024 * 1024) {
      event.target.value = ''
      setEvidenceFileName('')

      setError(
        'La evidencia no debe superar los 10 MB.',
      )

      return
    }

    setEvidenceFileName(file.name)
    setError('')
  }

  const handleCompleteSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')

    if (!deliveryToComplete || !session) {
      setError(
        'La entrega o la sesión ya no está disponible.',
      )

      return
    }

    if (
      !deliveryToComplete
        .recipientConfirmation
    ) {
      setError(
        'El colaborador todavía no ha confirmado la recepción.',
      )

      return
    }

    if (!evidenceFileName) {
      setError(
        'Selecciona la evidencia de entrega.',
      )

      return
    }

    const confirmed = window.confirm(
      'Esta acción marcará la entrega como completada, la compra como entregada y cerrará automáticamente la operación. ¿Deseas continuar?',
    )

    if (!confirmed) {
      return
    }

    setIsProcessing(true)

    try {
      const result =
        await completeDelivery(
          {
            deliveryId:
              deliveryToComplete.id,

            evidenceFileName,

            evidenceSharePointDocumentId:
              evidenceSharePointDocumentId
                .trim() || undefined,

            evidenceSharePointUrl:
              evidenceSharePointUrl.trim() ||
              undefined,

            completionObservation:
              completionObservation.trim() ||
              undefined,
          },
          session,
        )

      resetCompletionForm()

      setMessage(
        `Entrega ${result.delivery.id} completada. La compra ${result.purchase.id} fue cerrada automáticamente.`,
      )

      await loadData()
    } catch (requestError) {
      console.error(
        'No se pudo completar la entrega:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo completar la entrega.',
      )
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div
      className={
        isSidebarOpen
          ? 'ti-module-page ti-sidebar-visible'
          : 'ti-module-page'
      }
    >
      <InventorySidebar
        isOpen={isSidebarOpen}
        onClose={() =>
          setIsSidebarOpen(false)
        }
      />

      {isSidebarOpen && (
        <button
          className="inventory-sidebar-overlay"
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={() =>
            setIsSidebarOpen(false)
          }
        />
      )}

      <main className="deliveries-management-page">
        <header className="deliveries-management-header">
  <div className="deliveries-title-group">
    <span className="deliveries-module-label">
      Portal Operativo TI
    </span>

    <h1>
      Gestión de entregas
    </h1>

    <p>
      Programa la entrega de los activos adjudicados,
      consulta la conformidad del colaborador y valida
      el cierre definitivo de cada operación.
    </p>

    <div className="deliveries-process-summary">
      <Truck size={17} />

      <span>
        Factura disponible
      </span>

      <span className="deliveries-process-arrow">
        →
      </span>

      <span>
        Entrega programada
      </span>

      <span className="deliveries-process-arrow">
        →
      </span>

      <span>
        Recepción confirmada
      </span>

      <span className="deliveries-process-arrow">
        →
      </span>

      <strong>
        Operación cerrada
      </strong>
    </div>
  </div>

  <button
    className="secondary-action-button"
    type="button"
    disabled={isLoading}
    onClick={() => {
      void loadData()
    }}
  >
    <RefreshCw size={18} />
    Actualizar
  </button>
</header>



        {error &&
          !purchaseToSchedule &&
          !deliveryToComplete && (
            <div
              className="inventory-message"
              role="alert"
            >
              <CircleAlert size={18} />
              <span>{error}</span>

              <button
                type="button"
                aria-label="Cerrar error"
                onClick={() =>
                  setError('')
                }
              >
                ×
              </button>
            </div>
          )}

        {message && (
          <div
            className="inventory-message"
            role="status"
          >
            <CheckCircle2 size={18} />
            <span>{message}</span>

            <button
              type="button"
              aria-label="Cerrar mensaje"
              onClick={() =>
                setMessage('')
              }
            >
              ×
            </button>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <FileText size={22} />

            <div>
              <strong>{metrics.ready}</strong>
              <span>Listas para programar</span>
            </div>
          </article>

          <article>
            <Truck size={22} />

            <div>
              <strong>
                {metrics.scheduled}
              </strong>

              <span>Programadas</span>
            </div>
          </article>

          <article>
            <ShieldCheck size={22} />

            <div>
              <strong>
                {metrics.confirmed}
              </strong>

              <span>
                Recepción confirmada
              </span>
            </div>
          </article>

          <article>
            <PackageCheck size={22} />

            <div>
              <strong>
                {metrics.completed}
              </strong>

              <span>Completadas</span>
            </div>
          </article>
        </section>

        {isLoading ? (
          <div className="auction-list-loading">
            <LoaderCircle
              className="loading-spinner"
              size={26}
            />

            <span>
              Consultando entregas…
            </span>
          </div>
        ) : (
          <>
            <section className="inventory-panel">
              <div className="deliveries-section-heading">
                <div>
                  <strong>
                    Compras listas para entrega
                  </strong>

                  <span>
                    Compras con factura disponible y
                    sin una entrega programada.
                  </span>
                </div>
              </div>

              {purchasesReadyForDelivery.length ===
              0 ? (
                <div className="inventory-empty">
                  No hay compras pendientes de
                  programación.
                </div>
              ) : (
                <div className="inventory-table-wrapper">
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>Compra</th>
                        <th>Activo</th>
                        <th>Adjudicatario</th>
                        <th>Importe</th>
                        <th>Factura</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>

                    <tbody>
                      {purchasesReadyForDelivery.map(
                        (purchase) => (
                          <tr key={purchase.id}>
                            <td>
                              <strong>
                                {purchase.id}
                              </strong>

                              <span>
                                {formatDate(
                                  purchase.createdAt,
                                )}
                              </span>
                            </td>

                            <td>
                              <strong>
                                {
                                  purchase.assetName
                                }
                              </strong>

                              <span>
                                {purchase.assetCode ??
                                  purchase.assetId}
                              </span>
                            </td>

                            <td>
                              <strong>
                                {
                                  purchase.buyerDisplayName
                                }
                              </strong>

                              <span>
                                {
                                  purchase.buyerEmail
                                }
                              </span>
                            </td>

                            <td>
                              <strong>
                                {formatCurrency(
                                  purchase.amount,
                                )}
                              </strong>
                            </td>

                            <td>
                              <strong>
                                {purchase.invoiceId}
                              </strong>

                              <span className="status-chip success">
                                Disponible
                              </span>
                            </td>

                            <td>
                              <button
                                className="primary-button"
                                type="button"
                                onClick={() => {
                                  setPurchaseToSchedule(
                                    purchase,
                                  )

                                  setMessage('')
                                  setError('')
                                }}
                              >
                                <CalendarClock
                                  size={17}
                                />
                                Programar
                              </button>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="inventory-panel">
              <div className="deliveries-section-heading">
                <div>
                  <strong>
                    Entregas programadas
                  </strong>

                  <span>
                    El cierre solo se habilita
                    después de la conformidad del
                    colaborador.
                  </span>
                </div>
              </div>

              {scheduledDeliveries.length ===
              0 ? (
                <div className="inventory-empty">
                  No existen entregas programadas.
                </div>
              ) : (
                <div className="inventory-table-wrapper">
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>Entrega</th>
                        <th>Activo</th>
                        <th>Colaborador</th>
                        <th>Programación</th>
                        <th>Conformidad</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>

                    <tbody>
                      {scheduledDeliveries.map(
                        (delivery) => (
                          <tr key={delivery.id}>
                            <td>
                              <strong>
                                {delivery.id}
                              </strong>

                              <span>
                                {
                                  delivery.purchaseId
                                }
                              </span>
                            </td>

                            <td>
                              <strong>
                                {
                                  delivery.assetName
                                }
                              </strong>

                              <span>
                                {delivery.assetCode ??
                                  delivery.assetId}
                              </span>
                            </td>

                            <td>
                              <strong>
                                {
                                  delivery.buyerDisplayName
                                }
                              </strong>

                              <span>
                                {
                                  delivery.buyerEmail
                                }
                              </span>
                            </td>

                            <td>
                              <strong>
                                {formatDate(
                                  delivery.scheduledAt,
                                )}
                              </strong>

                              <span>
                                {
                                  delivery.deliveryLocation
                                }
                              </span>
                            </td>

                            <td>
                              <span
                                className={
                                  delivery.recipientConfirmation
                                    ? 'status-chip success'
                                    : 'status-chip warning'
                                }
                              >
                                {delivery.recipientConfirmation
                                  ? 'Confirmada'
                                  : 'Pendiente'}
                              </span>

                              {delivery.recipientName && (
                                <span>
                                  {
                                    delivery.recipientName
                                  }
                                </span>
                              )}
                            </td>

                            <td>
                              <button
                                className="primary-button"
                                type="button"
                                disabled={
                                  !delivery.recipientConfirmation ||
                                  new Date(
                                    delivery.scheduledAt,
                                  ).getTime() >
                                    Date.now()
                                }
                                onClick={() => {
                                  setDeliveryToComplete(
                                    delivery,
                                  )

                                  setMessage('')
                                  setError('')
                                }}
                              >
                                <FileCheck2
                                  size={17}
                                />
                                Validar y cerrar
                              </button>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {purchaseToSchedule && (
        <div className="asset-modal-backdrop">
          <section
            className="delivery-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-delivery-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Programar entrega
                </span>

                <h2 id="schedule-delivery-title">
                  {
                    purchaseToSchedule.assetName
                  }
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar programación"
                disabled={isProcessing}
                onClick={resetScheduleForm}
              >
                <X size={21} />
              </button>
            </div>

            <div className="delivery-summary">
              <div>
                <span>Compra</span>

                <strong>
                  {purchaseToSchedule.id}
                </strong>
              </div>

              <div>
                <span>Colaborador</span>

                <strong>
                  {
                    purchaseToSchedule.buyerDisplayName
                  }
                </strong>
              </div>

              <div>
                <span>Importe</span>

                <strong>
                  {formatCurrency(
                    purchaseToSchedule.amount,
                  )}
                </strong>
              </div>

              <div>
                <span>Factura</span>

                <strong>
                  {
                    purchaseToSchedule.invoiceId
                  }
                </strong>
              </div>
            </div>

            <form
              className="delivery-form"
              onSubmit={handleScheduleSubmit}
            >
              <label htmlFor="delivery-date">
                Fecha y hora de entrega
              </label>

              <input
                id="delivery-date"
                type="datetime-local"
                min={toDateTimeLocal(new Date())}
                value={scheduledAt}
                disabled={isProcessing}
                onChange={(event) => {
                  setScheduledAt(
                    event.target.value,
                  )

                  setError('')
                }}
              />

              <label htmlFor="delivery-location">
  Lugar de entrega
</label>

<select
  id="delivery-location"
  value={deliveryLocation}
  disabled={isProcessing}
  required
  onChange={(event) => {
    setDeliveryLocation(
      event.target.value,
    )

    setError('')
  }}
>
  <option value="">
    Selecciona una sede de entrega
  </option>

  <option value="Planta El Agustino">
    Planta El Agustino
  </option>

  <option value="Planta Ñaña">
    Planta Ñaña
  </option>

  <option value="Oficina San Borja">
    Oficina San Borja
  </option>
</select>

<small className="delivery-location-help">
  El colaborador deberá acercarse a la sede
  seleccionada en la fecha y hora programadas.
</small>


              <label htmlFor="delivery-instructions">
                Instrucciones
              </label>

              <textarea
                id="delivery-instructions"
                rows={4}
                maxLength={500}
                value={deliveryInstructions}
                disabled={isProcessing}
                onChange={(event) =>
                  setDeliveryInstructions(
                    event.target.value,
                  )
                }
              />

              {error && (
                <div
                  className="auction-form-message error"
                  role="alert"
                >
                  <CircleAlert size={19} />
                  <span>{error}</span>
                </div>
              )}

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  disabled={isProcessing}
                  onClick={resetScheduleForm}
                >
                  Cancelar
                </button>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <LoaderCircle
                        className="loading-spinner"
                        size={18}
                      />
                      Programando…
                    </>
                  ) : (
                    <>
                      <CalendarClock size={18} />
                      Programar entrega
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deliveryToComplete && (
        <div className="asset-modal-backdrop">
          <section
            className="delivery-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="complete-delivery-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Validación final de TI
                </span>

                <h2 id="complete-delivery-title">
                  {
                    deliveryToComplete.assetName
                  }
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar validación"
                disabled={isProcessing}
                onClick={resetCompletionForm}
              >
                <X size={21} />
              </button>
            </div>

            <div className="delivery-completion-checklist">
              <div>
                <CheckCircle2 size={18} />
                Factura disponible
              </div>

              <div>
                <CheckCircle2 size={18} />
                Entrega programada
              </div>

              <div>
                <CheckCircle2 size={18} />
                Fecha de entrega alcanzada
              </div>

              <div>
                <CheckCircle2 size={18} />
                Conformidad del colaborador
              </div>
            </div>

            <div className="delivery-recipient-summary">
              <strong>
                Confirmación del receptor
              </strong>

              <span>
                Nombre:{' '}
                {deliveryToComplete.recipientName}
              </span>

              <span>
                Documento:{' '}
                {
                  deliveryToComplete.recipientDocument
                }
              </span>

              <span>
                Confirmado:{' '}
                {formatDate(
                  deliveryToComplete
                    .recipientConfirmedAt,
                )}
              </span>

              {deliveryToComplete
                .recipientObservation && (
                <span>
                  Observación:{' '}
                  {
                    deliveryToComplete
                      .recipientObservation
                  }
                </span>
              )}
            </div>

            <form
              className="delivery-form"
              onSubmit={handleCompleteSubmit}
            >
              <label htmlFor="delivery-evidence">
                Evidencia de entrega
              </label>

              <label
                className="payment-evidence-selector"
                htmlFor="delivery-evidence"
              >
                <Upload size={21} />

                <div>
                  <strong>
                    {evidenceFileName ||
                      'Seleccionar evidencia'}
                  </strong>

                  <span>
                    PDF, PNG, JPG o JPEG, máximo
                    10 MB
                  </span>
                </div>
              </label>

              <input
                id="delivery-evidence"
                className="payment-evidence-input"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                disabled={isProcessing}
                onChange={handleEvidenceChange}
              />

              <label htmlFor="delivery-document-id">
                ID documental de SharePoint
              </label>

              <input
                id="delivery-document-id"
                type="text"
                value={
                  evidenceSharePointDocumentId
                }
                disabled={isProcessing}
                placeholder="Opcional durante DEV"
                onChange={(event) =>
                  setEvidenceSharePointDocumentId(
                    event.target.value,
                  )
                }
              />

              <label htmlFor="delivery-sharepoint-url">
                URL de SharePoint
              </label>

              <input
                id="delivery-sharepoint-url"
                type="url"
                value={evidenceSharePointUrl}
                disabled={isProcessing}
                placeholder="https://..."
                onChange={(event) =>
                  setEvidenceSharePointUrl(
                    event.target.value,
                  )
                }
              />

              <label htmlFor="completion-observation">
                Observación final
              </label>

              <textarea
                id="completion-observation"
                rows={3}
                maxLength={500}
                value={completionObservation}
                disabled={isProcessing}
                onChange={(event) =>
                  setCompletionObservation(
                    event.target.value,
                  )
                }
              />

              {error && (
                <div
                  className="auction-form-message error"
                  role="alert"
                >
                  <CircleAlert size={19} />
                  <span>{error}</span>
                </div>
              )}

              <div className="delivery-final-notice">
                <ShieldCheck size={20} />

                <p>
                  Esta acción marcará la entrega y la
                  compra como completadas, y el activo
                  como entregado. No puede revertirse
                  desde la interfaz.
                </p>
              </div>

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  disabled={isProcessing}
                  onClick={resetCompletionForm}
                >
                  Cancelar
                </button>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <LoaderCircle
                        className="loading-spinner"
                        size={18}
                      />
                      Cerrando…
                    </>
                  ) : (
                    <>
                      <FileCheck2 size={18} />
                      Validar entrega y cerrar
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
