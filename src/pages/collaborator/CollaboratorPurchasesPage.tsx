import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import {
  Bell,
  CalendarClock,
  CircleAlert,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Truck,
  WalletCards,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { ConfirmReceiptModal } from '../../components/purchases/ConfirmReceiptModal'
import { ReportPaymentModal } from '../../components/purchases/ReportPaymentModal'
import {
  getDeliveryByPurchaseId,
} from '../../services/deliveryService'
import { repairInvalidPaymentDeadlines } from '../../services/purchaseMaintenanceService'
import {
  getCollaboratorPurchases,
  synchronizeAwardedPurchases,
} from '../../services/purchaseService'
import { useAuth } from '../../store/AuthContext'
import type {
  Delivery,
  Payment,
  Purchase,
  PurchaseStatus,
} from '../../types/purchase'

interface CollaboratorMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const collaboratorMenuItems:
  CollaboratorMenuItem[] = [
    {
      label: 'Dashboard',
      path: '/colaborador',
      icon: LayoutDashboard,
    },
    {
      label: 'Subastas activas',
      path: '/colaborador/subastas',
      icon: Gavel,
    },
    {
      label: 'Historial de ofertas',
      path: '/colaborador/ofertas',
      icon: TrendingUp,
    },
    {
      label: 'Mis compras',
      path: '/colaborador/compras',
      icon: PackageCheck,
    },
{
  label: 'Facturas y boletas',
  path: '/colaborador/documentos',
  icon: ReceiptText,
},

    {
      label: 'Notificaciones',
      path: '/colaborador/notificaciones',
      icon: Bell,
    },
  ]

const purchaseStatusLabels: Record<
  PurchaseStatus,
  string
> = {
  PENDING_PAYMENT: 'Pendiente de pago',
  PAYMENT_REPORTED: 'Pago informado',
  PAYMENT_OBSERVED: 'Pago observado',
  PAYMENT_VALIDATED: 'Pago validado',
  INVOICE_REQUESTED: 'Factura solicitada',
  INVOICE_AVAILABLE: 'Factura disponible',
  DELIVERY_SCHEDULED: 'Entrega programada',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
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

function getStatusClass(
  status: PurchaseStatus,
) {
  if (
    status === 'PAYMENT_VALIDATED' ||
    status === 'INVOICE_AVAILABLE' ||
    status === 'DELIVERED'
  ) {
    return 'status-chip success'
  }

  if (
    status === 'PAYMENT_OBSERVED' ||
    status === 'CANCELLED'
  ) {
    return 'status-chip danger'
  }

  return 'status-chip warning'
}

function getRemainingPaymentTime(
  paymentDueAt: string,
  currentTime: number,
) {
  const difference =
    new Date(paymentDueAt).getTime() -
    currentTime

  if (difference <= 0) {
    return 'Plazo vencido'
  }

  const totalMinutes = Math.floor(
    difference / 60_000,
  )

  const days = Math.floor(
    totalMinutes / (24 * 60),
  )

  const hours = Math.floor(
    (totalMinutes % (24 * 60)) / 60,
  )

  const minutes = totalMinutes % 60

  if (days > 0) {
    return `${days} d ${hours} h`
  }

  if (hours > 0) {
    return `${hours} h ${minutes} min`
  }

  return `${Math.max(minutes, 1)} min`
}

function getDeliveryStatusLabel(
  delivery: Delivery,
) {
  if (delivery.status === 'COMPLETED') {
    return 'Entrega completada'
  }

  if (delivery.recipientConfirmation) {
    return 'Recepción confirmada'
  }

  return 'Entrega programada'
}

export function CollaboratorPurchasesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [purchases, setPurchases] =
    useState<Purchase[]>([])

  const [
    deliveriesByPurchase,
    setDeliveriesByPurchase,
  ] = useState<Map<string, Delivery>>(
    new Map(),
  )

  const [
    detailPurchase,
    setDetailPurchase,
  ] = useState<Purchase | null>(null)

  const [
    paymentPurchase,
    setPaymentPurchase,
  ] = useState<Purchase | null>(null)

  const [
    deliveryToConfirm,
    setDeliveryToConfirm,
  ] = useState<Delivery | null>(null)

  const [isLoading, setIsLoading] =
    useState(true)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [currentTime, setCurrentTime] =
    useState(Date.now())

  const loadPurchases = useCallback(
    async () => {
      if (!session) {
        return
      }

      setIsLoading(true)
      setError('')

      try {
        await synchronizeAwardedPurchases()
        await repairInvalidPaymentDeadlines()

        const storedPurchases =
          await getCollaboratorPurchases(
            session.email,
          )

        const deliveryEntries =
          await Promise.all(
            storedPurchases.map(
              async (purchase) => {
                const delivery =
                  await getDeliveryByPurchaseId(
                    purchase.id,
                  )

                return {
                  purchaseId: purchase.id,
                  delivery,
                }
              },
            ),
          )

        const deliveryMap =
          new Map<string, Delivery>()

        deliveryEntries.forEach((entry) => {
          if (entry.delivery) {
            deliveryMap.set(
              entry.purchaseId,
              entry.delivery,
            )
          }
        })

        setPurchases(storedPurchases)
        setDeliveriesByPurchase(
          deliveryMap,
        )

        setDetailPurchase(
          (currentPurchase) => {
            if (!currentPurchase) {
              return null
            }

            return (
              storedPurchases.find(
                (purchase) =>
                  purchase.id ===
                  currentPurchase.id,
              ) ?? null
            )
          },
        )

        setDeliveryToConfirm(
          (currentDelivery) => {
            if (!currentDelivery) {
              return null
            }

            return (
              deliveryMap.get(
                currentDelivery.purchaseId,
              ) ?? null
            )
          },
        )
      } catch (requestError) {
        console.error(
          'No se pudieron cargar las compras:',
          requestError,
        )

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron consultar tus compras.',
        )
      } finally {
        setIsLoading(false)
      }
    },
    [session],
  )

  useEffect(() => {
    void loadPurchases()
  }, [loadPurchases])

  useEffect(() => {
    const intervalId =
      window.setInterval(() => {
        setCurrentTime(Date.now())
      }, 60_000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [])

  const metrics = useMemo(() => {
    return {
      total: purchases.length,

      pendingPayment: purchases.filter(
        (purchase) =>
          purchase.status ===
            'PENDING_PAYMENT' ||
          purchase.status ===
            'PAYMENT_OBSERVED',
      ).length,

      inProcess: purchases.filter(
        (purchase) =>
          purchase.status ===
            'PAYMENT_REPORTED' ||
          purchase.status ===
            'PAYMENT_VALIDATED' ||
          purchase.status ===
            'INVOICE_REQUESTED' ||
          purchase.status ===
            'INVOICE_AVAILABLE' ||
          purchase.status ===
            'DELIVERY_SCHEDULED',
      ).length,

      completed: purchases.filter(
        (purchase) =>
          purchase.status === 'DELIVERED',
      ).length,
    }
  }, [purchases])

  const handlePaymentReported = async (
    payment: Payment,
  ) => {
    setPaymentPurchase(null)

    setMessage(
      `Pago ${payment.id} informado correctamente. Quedó pendiente de validación por TI.`,
    )

    await loadPurchases()
  }

  const handleReceiptConfirmed = async (
    confirmedDelivery: Delivery,
  ) => {
    setDeliveryToConfirm(null)

    setMessage(
      `Recepción de ${confirmedDelivery.assetName} confirmada. TI deberá validar la entrega para cerrar la operación.`,
    )

    await loadPurchases()
  }

  return (
    <div
      className={
        isSidebarOpen
          ? 'collaborator-auctions-shell sidebar-visible'
          : 'collaborator-auctions-shell'
      }
    >
      <aside
        className={
          isSidebarOpen
            ? 'collaborator-auctions-sidebar open'
            : 'collaborator-auctions-sidebar'
        }
        aria-label="Navegación del Portal del Colaborador"
      >
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">
              QX
            </div>

            <div>
              <strong>Qroma Exchange</strong>
              <span>
                Portal del Colaborador
              </span>
            </div>
          </div>

          <button
            className="inventory-sidebar-close"
            type="button"
            aria-label="Cerrar menú lateral"
            onClick={() =>
              setIsSidebarOpen(false)
            }
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-navigation">
          {collaboratorMenuItems.map(
            (item) => {
              const Icon = item.icon

              const isActive =
                item.path ===
                location.pathname

              return (
                <button
                  key={item.label}
                  className={
                    isActive
                      ? 'navigation-item active'
                      : 'navigation-item'
                  }
                  type="button"
                  disabled={!item.path}
                  title={
                    item.path
                      ? item.label
                      : `${item.label}: módulo en construcción`
                  }
                  onClick={() => {
                    if (!item.path) {
                      return
                    }

                    navigate(item.path)

                    if (
                      window.innerWidth <= 900
                    ) {
                      setIsSidebarOpen(false)
                    }
                  }}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </button>
              )
            },
          )}
        </nav>

<SidebarSessionFooter />
      </aside>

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

      <main className="collaborator-purchases-page">
        <header className="collaborator-auctions-header">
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
              <span>
                Portal del Colaborador
              </span>

              <h1>Mis compras</h1>

              <p>
                Consulta tus adjudicaciones,
                pagos, facturas y entregas.
              </p>
            </div>
          </div>

          <div className="collaborator-auctions-user">
            <div>
              <strong>
                {session?.displayName}
              </strong>

              <span>
                {session?.roleLabel}
              </span>
            </div>

          
          </div>
        </header>

        {error && (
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
            <PackageCheck size={18} />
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
            <PackageCheck size={22} />

            <div>
              <strong>
                {metrics.total}
              </strong>

              <span>Total de compras</span>
            </div>
          </article>

          <article>
            <WalletCards size={22} />

            <div>
              <strong>
                {metrics.pendingPayment}
              </strong>

              <span>
                Pendientes de pago
              </span>
            </div>
          </article>

          <article>
            <ReceiptText size={22} />

            <div>
              <strong>
                {metrics.inProcess}
              </strong>

              <span>En proceso</span>
            </div>
          </article>

          <article>
            <ShieldCheck size={22} />

            <div>
              <strong>
                {metrics.completed}
              </strong>

              <span>Completadas</span>
            </div>
          </article>
        </section>

        <section className="collaborator-auctions-toolbar">
          <div>
            <strong>
              Adjudicaciones y compras
            </strong>

            <span>
              Cada compra procede de una
              subasta adjudicada automáticamente.
            </span>
          </div>

          <button
            className="secondary-action-button"
            type="button"
            disabled={isLoading}
            onClick={() => {
              void loadPurchases()
            }}
          >
            <RefreshCw size={18} />
            Actualizar
          </button>
        </section>

        {isLoading ? (
          <div className="auction-list-loading">
            <LoaderCircle
              className="loading-spinner"
              size={26}
            />

            <span>
              Consultando tus compras…
            </span>
          </div>
        ) : purchases.length === 0 ? (
          <section className="collaborator-auctions-empty">
            <PackageCheck size={42} />

            <h2>
              Todavía no tienes compras
            </h2>

            <p>
              Las subastas adjudicadas
              aparecerán automáticamente en esta
              sección.
            </p>
          </section>
        ) : (
          <section className="collaborator-purchases-grid">
            {purchases.map((purchase) => {
              const delivery =
                deliveriesByPurchase.get(
                  purchase.id,
                )

              const paymentIsPending =
                purchase.status ===
                  'PENDING_PAYMENT' ||
                purchase.status ===
                  'PAYMENT_OBSERVED'

              const scheduledTime =
                delivery
                  ? new Date(
                      delivery.scheduledAt,
                    ).getTime()
                  : 0

              const deliveryDateReached =
                Boolean(delivery) &&
                scheduledTime <= currentTime

              const canConfirmReceipt =
                purchase.status ===
                  'DELIVERY_SCHEDULED' &&
                delivery?.status ===
                  'SCHEDULED' &&
                !delivery
                  .recipientConfirmation &&
                deliveryDateReached

              return (
                <article
                  className="collaborator-purchase-card"
                  key={purchase.id}
                >
                  <div className="collaborator-bid-history-heading">
                    <div className="auction-card-icon">
                      <PackageCheck
                        size={26}
                      />
                    </div>

                    <div>
                      <span>
                        {purchase.id}
                      </span>

                      <h2>
                        {purchase.assetName}
                      </h2>
                    </div>

                    <span
                      className={getStatusClass(
                        purchase.status,
                      )}
                    >
                      {
                        purchaseStatusLabels[
                          purchase.status
                        ]
                      }
                    </span>
                  </div>

                  <div className="collaborator-purchase-data">
                    <div>
                      <span>
                        Importe adjudicado
                      </span>

                      <strong>
                        {formatCurrency(
                          purchase.amount,
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>Subasta</span>

                      <strong>
                        {purchase.auctionId}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Fecha de adjudicación
                      </span>

                      <strong>
                        {formatDate(
                          purchase.createdAt,
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Fecha límite de pago
                      </span>

                      <strong>
                        {formatDate(
                          purchase.paymentDueAt,
                        )}
                      </strong>
                    </div>
                  </div>

                  {paymentIsPending && (
                    <div className="purchase-payment-deadline">
                      <CalendarClock
                        size={19}
                      />

                      <div>
                        <strong>
                          Plazo para informar el
                          pago
                        </strong>

                        <span>
                          {getRemainingPaymentTime(
                            purchase.paymentDueAt,
                            currentTime,
                          )}
                        </span>
                      </div>
                    </div>
                  )}

                  {purchase.invoiceId && (
                    <div className="purchase-delivery-information">
                      <ReceiptText size={19} />

                      <div>
                        <strong>
                          {purchase.status ===
                            'INVOICE_REQUESTED'
                            ? 'Factura solicitada'
                            : 'Factura disponible'}
                        </strong>

                        <span>
                          {purchase.invoiceId}
                        </span>
                      </div>
                    </div>
                  )}

                  {delivery && (
                    <div className="purchase-delivery-information">
                      <Truck size={19} />

                      <div>
                        <strong>
                          {getDeliveryStatusLabel(
                            delivery,
                          )}
                        </strong>

                        <span>
                          {formatDate(
                            delivery.scheduledAt,
                          )}
                        </span>

                        <span>
                          {
                            delivery.deliveryLocation
                          }
                        </span>

                        {delivery.deliveryInstructions && (
                          <small>
                            {
                              delivery.deliveryInstructions
                            }
                          </small>
                        )}

                        {delivery.recipientConfirmation && (
                          <small>
                            Recepción confirmada
                            por{' '}
                            {delivery.recipientName}
                            {' · '}
                            {formatDate(
                              delivery
                                .recipientConfirmedAt,
                            )}
                          </small>
                        )}

                        {!deliveryDateReached &&
                          delivery.status ===
                            'SCHEDULED' && (
                            <small>
                              La recepción podrá
                              confirmarse cuando
                              llegue la fecha
                              programada.
                            </small>
                          )}
                      </div>
                    </div>
                  )}

                  <div className="purchase-card-actions">
                    <button
                      className="secondary-action-button"
                      type="button"
                      onClick={() =>
                        setDetailPurchase(
                          purchase,
                        )
                      }
                    >
                      Ver detalle
                    </button>

                    {paymentIsPending && (
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => {
                          setPaymentPurchase(
                            purchase,
                          )

                          setMessage('')
                          setError('')
                        }}
                      >
                        <WalletCards size={18} />
                        Informar pago
                      </button>
                    )}

                    {canConfirmReceipt &&
                      delivery && (
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => {
                            setDeliveryToConfirm(
                              delivery,
                            )

                            setMessage('')
                            setError('')
                          }}
                        >
                          <PackageCheck
                            size={18}
                          />
                          Confirmar recepción
                        </button>
                      )}
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </main>

      {detailPurchase && (
        <div className="asset-modal-backdrop">
          <section
            className="collaborator-bid-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-detail-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Detalle de compra
                </span>

                <h2 id="purchase-detail-title">
                  {detailPurchase.assetName}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() =>
                  setDetailPurchase(null)
                }
              >
                <X size={21} />
              </button>
            </div>

            <div className="collaborator-bid-summary">
              <div>
                <span>Compra</span>

                <strong>
                  {detailPurchase.id}
                </strong>
              </div>

              <div>
                <span>Estado</span>

                <strong>
                  {
                    purchaseStatusLabels[
                      detailPurchase.status
                    ]
                  }
                </strong>
              </div>

              <div>
                <span>
                  Importe adjudicado
                </span>

                <strong>
                  {formatCurrency(
                    detailPurchase.amount,
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Fecha límite de pago
                </span>

                <strong>
                  {formatDate(
                    detailPurchase
                      .paymentDueAt,
                  )}
                </strong>
              </div>

              <div>
                <span>Factura</span>

                <strong>
                  {detailPurchase.invoiceId ??
                    'Pendiente'}
                </strong>
              </div>

              <div>
                <span>Entrega</span>

                <strong>
                  {detailPurchase.deliveryId ??
                    'Pendiente'}
                </strong>
              </div>
            </div>

            {deliveriesByPurchase.get(
              detailPurchase.id,
            ) && (
              <div className="purchase-delivery-information">
                <Truck size={19} />

                <div>
                  <strong>
                    {getDeliveryStatusLabel(
                      deliveriesByPurchase.get(
                        detailPurchase.id,
                      ) as Delivery,
                    )}
                  </strong>

                  <span>
                    {formatDate(
                      deliveriesByPurchase.get(
                        detailPurchase.id,
                      )?.scheduledAt,
                    )}
                  </span>

                  <span>
                    {
                      deliveriesByPurchase.get(
                        detailPurchase.id,
                      )?.deliveryLocation
                    }
                  </span>
                </div>
              </div>
            )}

            <div className="asset-modal-actions">
              <button
                className="secondary-action-button"
                type="button"
                onClick={() =>
                  setDetailPurchase(null)
                }
              >
                Cerrar
              </button>
            </div>
          </section>
        </div>
      )}

      {paymentPurchase && session && (
        <ReportPaymentModal
          purchase={paymentPurchase}
          session={session}
          onClose={() =>
            setPaymentPurchase(null)
          }
          onPaymentReported={
            handlePaymentReported
          }
        />
      )}

      {deliveryToConfirm && session && (
        <ConfirmReceiptModal
          delivery={deliveryToConfirm}
          session={session}
          onClose={() =>
            setDeliveryToConfirm(null)
          }
          onConfirmed={
            handleReceiptConfirmed
          }
        />
      )}
    </div>
  )
}
