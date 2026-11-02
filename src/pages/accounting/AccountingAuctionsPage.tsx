import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Eye,
  FileText,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Trophy,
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
import {
  getAuctionBids,
  synchronizeAuctionStatuses,
} from '../../services/auctionService'
import { useAuth } from '../../store/AuthContext'
import type {
  Auction,
  AuctionBid,
  AuctionStatus,
} from '../../types/auction'

interface AccountingMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const accountingMenuItems: AccountingMenuItem[] = [
  {
    label: 'Dashboard contable',
    path: '/contabilidad',
    icon: LayoutDashboard,
  },
  {
    label: 'Resultados de subastas',
    path: '/contabilidad/subastas',
    icon: TrendingUp,
  },
  {
    label: 'Pagos validados',
    icon: CheckCircle2,
  },
  {
    label: 'Comprobantes',
    icon: FileText,
  },
  {
    label: 'Auditoría',
    icon: ShieldCheck,
  },
]

const statusLabels: Record<
  AuctionStatus,
  string
> = {
  DRAFT: 'Borrador',
  SCHEDULED: 'Programada',
  ACTIVE: 'Activa',
  AWARDED: 'Adjudicada',
  DESERTED: 'Desierta',
  CANCELLED: 'Cancelada',
}

function formatCurrency(value?: number) {
  if (value === undefined) {
    return 'Sin información'
  }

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
  status: AuctionStatus,
) {
  if (
    status === 'ACTIVE' ||
    status === 'AWARDED'
  ) {
    return 'status-chip success'
  }

  if (
    status === 'DESERTED' ||
    status === 'CANCELLED'
  ) {
    return 'status-chip danger'
  }

  return 'status-chip warning'
}

function getBidStatusLabel(
  status: AuctionBid['status'],
) {
  if (status === 'WINNING') {
    return 'Ganadora'
  }

  if (status === 'LEADING') {
    return 'Liderando'
  }

  if (status === 'OUTBID') {
    return 'Superada'
  }

  return 'Rechazada'
}

export function AccountingAuctionsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, logout } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [auctions, setAuctions] =
    useState<Auction[]>([])

  const [selectedAuction, setSelectedAuction] =
    useState<Auction | null>(null)

  const [selectedAuctionBids, setSelectedAuctionBids] =
    useState<AuctionBid[]>([])

  const [statusFilter, setStatusFilter] =
    useState<string>('ALL')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isLoadingBids, setIsLoadingBids] =
    useState(false)

  const [error, setError] = useState('')

  const loadAuctions = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const storedAuctions =
        await synchronizeAuctionStatuses()

      setAuctions(storedAuctions)

      setSelectedAuction(
        (currentAuction) => {
          if (!currentAuction) {
            return null
          }

          return (
            storedAuctions.find(
              (auction) =>
                auction.id === currentAuction.id,
            ) ?? null
          )
        },
      )
    } catch (requestError) {
      console.error(
        'No se pudieron cargar las subastas:',
        requestError,
      )

      setError(
        'No se pudieron consultar los resultados de las subastas.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAuctions()
  }, [loadAuctions])

  const filteredAuctions = useMemo(() => {
    if (statusFilter === 'ALL') {
      return auctions
    }

    return auctions.filter(
      (auction) =>
        auction.status === statusFilter,
    )
  }, [auctions, statusFilter])

  const metrics = useMemo(() => {
    const awardedAuctions = auctions.filter(
      (auction) =>
        auction.status === 'AWARDED',
    )

    const recoveredAmount =
      awardedAuctions.reduce(
        (total, auction) =>
          total +
          (auction.winningAmount ?? 0),
        0,
      )

    return {
      total: auctions.length,
      active: auctions.filter(
        (auction) =>
          auction.status === 'ACTIVE',
      ).length,
      awarded: awardedAuctions.length,
      recoveredAmount,
    }
  }, [auctions])

  const handleOpenDetail = async (
    auction: Auction,
  ) => {
    setSelectedAuction(auction)
    setSelectedAuctionBids([])
    setIsLoadingBids(true)
    setError('')

    try {
      const bids = await getAuctionBids(
        auction.id,
      )

      setSelectedAuctionBids(bids)
    } catch (requestError) {
      console.error(
        'No se pudo consultar el historial:',
        requestError,
      )

      setError(
        'No se pudo consultar el historial de ofertas.',
      )
    } finally {
      setIsLoadingBids(false)
    }
  }

  return (
    <div
      className={
        isSidebarOpen
          ? 'accounting-auctions-shell sidebar-visible'
          : 'accounting-auctions-shell'
      }
    >
      <aside
        className={
          isSidebarOpen
            ? 'accounting-auctions-sidebar open'
            : 'accounting-auctions-sidebar'
        }
        aria-label="Navegación del Portal de Contabilidad"
      >
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">
              QX
            </div>

            <div>
              <strong>Qroma Exchange</strong>
              <span>
                Portal de Contabilidad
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
          {accountingMenuItems.map((item) => {
            const Icon = item.icon

            const isActive =
              item.path === location.pathname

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

                  if (window.innerWidth <= 900) {
                    setIsSidebarOpen(false)
                  }
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <ShieldCheck size={17} />

          <span>
            Modo consulta protegido
          </span>
        </div>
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

      <main className="accounting-auctions-page">
        <header className="accounting-auctions-header">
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
                Portal de Contabilidad
              </span>

              <h1>
                Resultados de subastas
              </h1>

              <p>
                Consulta las ofertas, adjudicaciones
                y valores finales sin modificar el
                proceso.
              </p>
            </div>
          </div>

          <div className="accounting-user-actions">
            <div>
              <strong>
                {session?.displayName}
              </strong>

              <span>
                {session?.roleLabel}
              </span>
            </div>

            <button
              className="logout-button"
              type="button"
              onClick={logout}
            >
              <LogOut size={18} />
              Cerrar sesión
            </button>
          </div>
        </header>

        <div
          className="accounting-readonly-notice"
          role="status"
        >
          <ShieldCheck size={20} />

          <div>
            <strong>
              Acceso exclusivamente consultivo
            </strong>

            <span>
              Contabilidad puede revisar resultados,
              participantes e importes, pero no puede
              modificar subastas ni adjudicaciones.
            </span>
          </div>
        </div>

        {error && (
          <div
            className="inventory-message"
            role="alert"
          >
            <CircleAlert size={18} />
            <span>{error}</span>

            <button
              type="button"
              aria-label="Cerrar mensaje"
              onClick={() => setError('')}
            >
              ×
            </button>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <Gavel size={22} />

            <div>
              <strong>
                {metrics.total}
              </strong>

              <span>
                Total de subastas
              </span>
            </div>
          </article>

          <article>
            <CalendarClock size={22} />

            <div>
              <strong>
                {metrics.active}
              </strong>

              <span>
                Subastas activas
              </span>
            </div>
          </article>

          <article>
            <Trophy size={22} />

            <div>
              <strong>
                {metrics.awarded}
              </strong>

              <span>
                Adjudicadas
              </span>
            </div>
          </article>

          <article>
            <TrendingUp size={22} />

            <div>
              <strong>
                {formatCurrency(
                  metrics.recoveredAmount,
                )}
              </strong>

              <span>
                Valor adjudicado
              </span>
            </div>
          </article>
        </section>

        <section className="accounting-toolbar">
          <div>
            <strong>
              Consulta de resultados
            </strong>

            <span>
              La información proviene directamente de
              Firestore.
            </span>
          </div>

          <div className="accounting-toolbar-actions">
            <select
              value={statusFilter}
              aria-label="Filtrar por estado"
              onChange={(event) =>
                setStatusFilter(
                  event.target.value,
                )
              }
            >
              <option value="ALL">
                Todos los estados
              </option>

              <option value="SCHEDULED">
                Programadas
              </option>

              <option value="ACTIVE">
                Activas
              </option>

              <option value="AWARDED">
                Adjudicadas
              </option>

              <option value="DESERTED">
                Desiertas
              </option>

              <option value="CANCELLED">
                Canceladas
              </option>
            </select>

            <button
              className="secondary-action-button"
              type="button"
              disabled={isLoading}
              onClick={() => {
                void loadAuctions()
              }}
            >
              <RefreshCw size={18} />
              Actualizar
            </button>
          </div>
        </section>

        {isLoading ? (
          <div className="auction-list-loading">
            <LoaderCircle
              className="loading-spinner"
              size={26}
            />

            <span>
              Consultando resultados…
            </span>
          </div>
        ) : (
          <section className="inventory-panel">
            <div className="inventory-table-wrapper">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Subasta</th>
                    <th>Activo</th>
                    <th>Estado</th>
                    <th>Precio base</th>
                    <th>Importe final</th>
                    <th>Ofertas</th>
                    <th>Ganador</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAuctions.map(
                    (auction) => (
                      <tr key={auction.id}>
                        <td>
                          <strong>
                            {auction.id}
                          </strong>

                          <span>
                            {formatDate(
                              auction.createdAt,
                            )}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {auction.assetName}
                          </strong>

                          <span>
                            {auction.assetCode ??
                              auction.assetId}
                          </span>
                        </td>

                        <td>
                          <span
                            className={getStatusClass(
                              auction.status,
                            )}
                          >
                            {
                              statusLabels[
                                auction.status
                              ]
                            }
                          </span>
                        </td>

                        <td>
                          <strong>
                            {formatCurrency(
                              auction.basePrice,
                            )}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {formatCurrency(
                              auction.winningAmount ??
                                auction.currentAmount,
                            )}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {auction.bidCount}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {auction.status ===
                              'AWARDED'
                              ? auction.currentWinnerAlias ??
                                auction.winnerUserId ??
                                'Adjudicatario registrado'
                              : 'Pendiente'}
                          </strong>
                        </td>

                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              title="Consultar detalle"
                              onClick={() => {
                                void handleOpenDetail(
                                  auction,
                                )
                              }}
                            >
                              <Eye size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>

              {filteredAuctions.length === 0 && (
                <div className="inventory-empty">
                  No existen subastas para el filtro
                  seleccionado.
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {selectedAuction && (
        <div className="asset-modal-backdrop">
          <section
            className="accounting-auction-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="accounting-auction-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Consulta contable
                </span>

                <h2 id="accounting-auction-title">
                  {selectedAuction.assetName}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar consulta"
                onClick={() =>
                  setSelectedAuction(null)
                }
              >
                <X size={21} />
              </button>
            </div>

            <div className="accounting-result-summary">
              <div>
                <span>Estado</span>

                <strong>
                  {
                    statusLabels[
                      selectedAuction.status
                    ]
                  }
                </strong>
              </div>

              <div>
                <span>Precio base</span>

                <strong>
                  {formatCurrency(
                    selectedAuction.basePrice,
                  )}
                </strong>
              </div>

              <div>
                <span>Importe actual/final</span>

                <strong>
                  {formatCurrency(
                    selectedAuction
                      .winningAmount ??
                      selectedAuction
                        .currentAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>Total de ofertas</span>

                <strong>
                  {selectedAuction.bidCount}
                </strong>
              </div>

              <div>
                <span>Inicio</span>

                <strong>
                  {formatDate(
                    selectedAuction.startAt,
                  )}
                </strong>
              </div>

              <div>
                <span>Cierre programado</span>

                <strong>
                  {formatDate(
                    selectedAuction.endAt,
                  )}
                </strong>
              </div>

              <div>
                <span>Cierre real</span>

                <strong>
                  {formatDate(
                    selectedAuction.closedAt,
                  )}
                </strong>
              </div>

              <div>
                <span>Adjudicatario</span>

                <strong>
                  {selectedAuction.status ===
                    'AWARDED'
                    ? selectedAuction
                        .currentWinnerAlias ??
                      selectedAuction
                        .winnerUserId ??
                      'Registrado'
                    : 'Pendiente'}
                </strong>
              </div>
            </div>

            <section className="accounting-bids-panel">
              <div className="import-issues-heading">
                <strong>
                  Historial de ofertas
                </strong>

                <span>
                  Consulta sin permisos de edición
                </span>
              </div>

              {isLoadingBids ? (
                <div className="auction-list-loading">
                  <LoaderCircle
                    className="loading-spinner"
                    size={22}
                  />

                  <span>
                    Consultando ofertas…
                  </span>
                </div>
              ) : selectedAuctionBids.length ===
                0 ? (
                <div className="inventory-empty">
                  La subasta no tiene ofertas
                  registradas.
                </div>
              ) : (
                <div className="accounting-bids-list">
                  {selectedAuctionBids.map(
                    (bid) => (
                      <article key={bid.id}>
                        <div>
                          <strong>
                            {bid.bidderDisplayName}
                          </strong>

                          <span>
                            {bid.bidderEmail}
                          </span>
                        </div>

                        <div>
                          <strong>
                            {formatCurrency(
                              bid.amount,
                            )}
                          </strong>

                          <span>
                            {formatDate(
                              bid.createdAt,
                            )}
                          </span>
                        </div>

                        <span
                          className={
                            bid.status ===
                              'WINNING' ||
                            bid.status ===
                              'LEADING'
                              ? 'status-chip success'
                              : 'status-chip warning'
                          }
                        >
                          {getBidStatusLabel(
                            bid.status,
                          )}
                        </span>
                      </article>
                    ),
                  )}
                </div>
              )}
            </section>

            <div className="accounting-modal-notice">
              <ShieldCheck size={19} />

              <span>
                Esta vista no permite modificar el
                resultado ni ejecutar el cierre.
              </span>
            </div>

            <div className="asset-modal-actions">
              <button
                className="secondary-action-button"
                type="button"
                onClick={() =>
                  setSelectedAuction(null)
                }
              >
                Cerrar
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
