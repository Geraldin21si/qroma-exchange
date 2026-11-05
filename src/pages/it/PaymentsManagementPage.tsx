import {
  CheckCircle2,
  CircleAlert,
  Eye,
  FileText,
  LoaderCircle,
  Menu,
  RefreshCw,
  ShieldAlert,
  WalletCards,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import {
  getPaymentsForReview,
  reviewPayment,
} from '../../services/paymentReviewService'
import { getPurchases } from '../../services/purchaseService'
import { useAuth } from '../../store/AuthContext'
import type {
  Payment,
  Purchase,
} from '../../types/purchase'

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

  return new Date(value).toLocaleString('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export function PaymentsManagementPage() {
  const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [payments, setPayments] =
    useState<Payment[]>([])

  const [purchases, setPurchases] =
    useState<Purchase[]>([])

  const [selectedPayment, setSelectedPayment] =
    useState<Payment | null>(null)

  const [observation, setObservation] =
    useState('')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isReviewing, setIsReviewing] =
    useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadPayments = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const [
        storedPayments,
        storedPurchases,
      ] = await Promise.all([
        getPaymentsForReview(),
        getPurchases(),
      ])

      setPayments(storedPayments)
      setPurchases(storedPurchases)

      setSelectedPayment(
        (currentPayment) => {
          if (!currentPayment) {
            return null
          }

          return (
            storedPayments.find(
              (payment) =>
                payment.id === currentPayment.id,
            ) ?? null
          )
        },
      )
    } catch (requestError) {
      console.error(
        'No se pudieron cargar los pagos:',
        requestError,
      )

      setError(
        'No se pudieron consultar los pagos pendientes.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPayments()
  }, [loadPayments])

  const purchaseById = useMemo(() => {
    return new Map(
      purchases.map((purchase) => [
        purchase.id,
        purchase,
      ]),
    )
  }, [purchases])

  const selectedPurchase =
    selectedPayment
      ? purchaseById.get(
          selectedPayment.purchaseId,
        ) ?? null
      : null

  const metrics = useMemo(() => {
    const totalReportedAmount =
      payments.reduce(
        (total, payment) =>
          total + payment.reportedAmount,
        0,
      )

    const exactAmountCount =
      payments.filter(
        (payment) =>
          payment.reportedAmount ===
          payment.expectedAmount,
      ).length

    const differentAmountCount =
      payments.length - exactAmountCount

    return {
      pending: payments.length,
      exactAmount: exactAmountCount,
      differentAmount:
        differentAmountCount,
      totalReportedAmount,
    }
  }, [payments])

  const openPaymentDetail = (
    payment: Payment,
  ) => {
    setSelectedPayment(payment)
    setObservation('')
    setError('')
    setMessage('')
  }

  const closePaymentDetail = () => {
    if (isReviewing) {
      return
    }

    setSelectedPayment(null)
    setObservation('')
    setError('')
  }

  const handleReview = async (
    approved: boolean,
  ) => {
    if (!selectedPayment || !session) {
      return
    }

    if (
      !approved &&
      !observation.trim()
    ) {
      setError(
        'Indica el motivo por el que observas el pago.',
      )

      return
    }

    setIsReviewing(true)
    setError('')

    try {
      const result = await reviewPayment(
        {
          paymentId: selectedPayment.id,
          approved,
          observation:
            observation.trim() || undefined,
        },
        session,
      )

      setSelectedPayment(null)
      setObservation('')

      setMessage(
        approved
          ? `Pago ${result.payment.id} validado. La factura fue solicitada a Servicios Sociales.`
          : `Pago ${result.payment.id} observado. El colaborador podrá informar nuevamente el pago.`,
      )

      await loadPayments()
    } catch (requestError) {
      console.error(
        'No se pudo revisar el pago:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo completar la revisión.',
      )
    } finally {
      setIsReviewing(false)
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

      <main className="payments-management-page">
        <header className="payments-management-header">
          <div className="create-auction-title-row">
            <button
              className="inventory-menu-button"
              type="button"
              aria-label={
                isSidebarOpen
                  ? 'Ocultar menú lateral'
                  : 'Mostrar menú lateral'
              }
              aria-expanded={isSidebarOpen}
              onClick={() =>
                setIsSidebarOpen(
                  (currentValue) =>
                    !currentValue,
                )
              }
            >
              <Menu size={22} />
            </button>

            <div>
              <span>Portal Operativo TI</span>

              <h1>Pagos pendientes</h1>

              <p>
                Revisa la información reportada por
                los colaboradores antes de solicitar
                la factura.
              </p>
            </div>
          </div>

          <button
            className="secondary-action-button"
            type="button"
            disabled={isLoading}
            onClick={() => {
              void loadPayments()
            }}
          >
            <RefreshCw size={18} />
            Actualizar
          </button>
        </header>

        {error && !selectedPayment && (
          <div
            className="inventory-message"
            role="alert"
          >
            <CircleAlert size={18} />
            <span>{error}</span>

            <button
              type="button"
              aria-label="Cerrar error"
              onClick={() => setError('')}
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
              onClick={() => setMessage('')}
            >
              ×
            </button>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <WalletCards size={22} />

            <div>
              <strong>
                {metrics.pending}
              </strong>

              <span>
                Pendientes de revisión
              </span>
            </div>
          </article>

          <article>
            <CheckCircle2 size={22} />

            <div>
              <strong>
                {metrics.exactAmount}
              </strong>

              <span>
                Importe coincidente
              </span>
            </div>
          </article>

          <article>
            <ShieldAlert size={22} />

            <div>
              <strong>
                {metrics.differentAmount}
              </strong>

              <span>
                Importe diferente
              </span>
            </div>
          </article>

          <article>
            <FileText size={22} />

            <div>
              <strong>
                {formatCurrency(
                  metrics.totalReportedAmount,
                )}
              </strong>

              <span>
                Total informado
              </span>
            </div>
          </article>
        </section>

        <section className="inventory-panel">
          {isLoading ? (
            <div className="auction-list-loading">
              <LoaderCircle
                className="loading-spinner"
                size={25}
              />

              <span>
                Consultando pagos pendientes…
              </span>
            </div>
          ) : payments.length === 0 ? (
            <div className="payments-empty-state">
              <CheckCircle2 size={43} />

              <h2>
                No hay pagos pendientes
              </h2>

              <p>
                Todos los pagos informados ya fueron
                revisados.
              </p>
            </div>
          ) : (
            <div className="inventory-table-wrapper">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Pago</th>
                    <th>Compra y activo</th>
                    <th>Colaborador</th>
                    <th>Importe</th>
                    <th>Operación</th>
                    <th>Comprobante</th>
                    <th>Fecha informada</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment) => {
                    const purchase =
                      purchaseById.get(
                        payment.purchaseId,
                      )

                    const amountMatches =
                      payment.reportedAmount ===
                      payment.expectedAmount

                    return (
                      <tr key={payment.id}>
                        <td>
                          <strong>
                            {payment.id}
                          </strong>

                          <span className="status-chip warning">
                            Pendiente
                          </span>
                        </td>

                        <td>
                          <strong>
                            {purchase?.assetName ??
                              payment.assetId}
                          </strong>

                          <span>
                            {payment.purchaseId}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              payment.payerDisplayName
                            }
                          </strong>

                          <span>
                            {payment.payerEmail}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {formatCurrency(
                              payment.reportedAmount,
                            )}
                          </strong>

                          <span
                            className={
                              amountMatches
                                ? 'payment-match success'
                                : 'payment-match danger'
                            }
                          >
                            {amountMatches
                              ? 'Coincide'
                              : `Esperado: ${formatCurrency(
                                  payment.expectedAmount,
                                )}`}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              payment.operationNumber
                            }
                          </strong>

                          <span>
                            {payment.financialEntity ??
                              'Entidad no informada'}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {payment.evidenceFileName ??
                              'No informado'}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {formatDate(
                              payment.paymentDate,
                            )}
                          </strong>

                          <span>
                            Reportado:{' '}
                            {formatDate(
                              payment.reportedAt,
                            )}
                          </span>
                        </td>

                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              title="Revisar pago"
                              onClick={() =>
                                openPaymentDetail(
                                  payment,
                                )
                              }
                            >
                              <Eye size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {selectedPayment && (
        <div className="asset-modal-backdrop">
          <section
            className="payment-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-review-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>Revisión de pago</span>

                <h2 id="payment-review-title">
                  {selectedPurchase?.assetName ??
                    selectedPayment.purchaseId}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar revisión"
                disabled={isReviewing}
                onClick={closePaymentDetail}
              >
                <X size={21} />
              </button>
            </div>

            <div className="payment-review-summary">
              <div>
                <span>Compra</span>

                <strong>
                  {selectedPayment.purchaseId}
                </strong>
              </div>

              <div>
                <span>Colaborador</span>

                <strong>
                  {
                    selectedPayment.payerDisplayName
                  }
                </strong>
              </div>

              <div>
                <span>Importe esperado</span>

                <strong>
                  {formatCurrency(
                    selectedPayment.expectedAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>Importe informado</span>

                <strong>
                  {formatCurrency(
                    selectedPayment.reportedAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>Número de operación</span>

                <strong>
                  {
                    selectedPayment.operationNumber
                  }
                </strong>
              </div>

              <div>
                <span>Entidad financiera</span>

                <strong>
                  {selectedPayment.financialEntity ??
                    'No informada'}
                </strong>
              </div>

              <div>
                <span>Fecha del pago</span>

                <strong>
                  {formatDate(
                    selectedPayment.paymentDate,
                  )}
                </strong>
              </div>

              <div>
                <span>Comprobante</span>

                <strong>
                  {selectedPayment.evidenceFileName ??
                    'No informado'}
                </strong>
              </div>
            </div>

            {selectedPayment.observation && (
              <div className="payment-original-observation">
                <strong>
                  Observación del colaborador
                </strong>

                <p>
                  {selectedPayment.observation}
                </p>
              </div>
            )}

            <label
              className="payment-review-label"
              htmlFor="payment-review-observation"
            >
              Observación de TI
            </label>

            <textarea
              id="payment-review-observation"
              className="payment-review-textarea"
              rows={4}
              maxLength={500}
              value={observation}
              disabled={isReviewing}
              placeholder="Obligatoria si el pago será observado"
              onChange={(event) => {
                setObservation(
                  event.target.value,
                )

                setError('')
              }}
            />

            <small className="auction-field-help">
              {observation.length}/500 caracteres
            </small>

            {error && (
              <div
                className="auction-form-message error"
                role="alert"
              >
                <CircleAlert size={19} />
                <span>{error}</span>
              </div>
            )}

            <div className="payment-review-notice">
              <ShieldAlert size={20} />

              <p>
                Validar el pago generará una solicitud
                de factura para Servicios Sociales.
                Observarlo permitirá que el colaborador
                vuelva a informar el pago.
              </p>
            </div>

            <div className="asset-modal-actions payment-review-actions">
              <button
                className="secondary-action-button danger-action"
                type="button"
                disabled={isReviewing}
                onClick={() => {
                  void handleReview(false)
                }}
              >
                <ShieldAlert size={18} />
                Observar pago
              </button>

              <button
                className="primary-button"
                type="button"
                disabled={isReviewing}
                onClick={() => {
                  void handleReview(true)
                }}
              >
                {isReviewing ? (
                  <>
                    <LoaderCircle
                      className="loading-spinner"
                      size={18}
                    />
                    Procesando…
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    Validar pago
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
