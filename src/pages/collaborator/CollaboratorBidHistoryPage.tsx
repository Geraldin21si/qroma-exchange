import {
  Bell,
  CircleAlert,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  PackageCheck,
  ReceiptText,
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
  getCollaboratorBidHistory,
  type CollaboratorBidHistoryItem,
} from '../../services/collaboratorBidService'
import { useAuth } from '../../store/AuthContext'

interface CollaboratorMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const collaboratorMenuItems: CollaboratorMenuItem[] = [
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
    icon: PackageCheck,
  },
  {
    label: 'Facturas y boletas',
    icon: ReceiptText,
  },
  {
    label: 'Notificaciones',
    icon: Bell,
  },
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

function getBidStatus(
  item: CollaboratorBidHistoryItem,
) {
  if (item.isWinning) {
    return {
      label: 'Ganadora',
      className: 'status-chip success',
    }
  }

  if (item.isLeading) {
    return {
      label: 'Liderando',
      className: 'status-chip success',
    }
  }

  if (item.isOutbid) {
    return {
      label: 'Superada',
      className: 'status-chip warning',
    }
  }

  return {
    label: 'Registrada',
    className: 'status-chip warning',
  }
}

export function CollaboratorBidHistoryPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, logout } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [history, setHistory] = useState<
    CollaboratorBidHistoryItem[]
  >([])

  const [isLoading, setIsLoading] =
    useState(true)

  const [error, setError] = useState('')

  const loadHistory = useCallback(async () => {
    if (!session) {
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const storedHistory =
        await getCollaboratorBidHistory(
          session.email,
        )

      setHistory(storedHistory)
    } catch (requestError) {
      console.error(
        'No se pudo cargar el historial:',
        requestError,
      )

      setError(
        'No se pudo consultar tu historial de ofertas.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [session])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const metrics = useMemo(() => {
    const auctionIds = new Set(
      history.map(
        (item) => item.bid.auctionId,
      ),
    )

    return {
      bids: history.length,
      auctions: auctionIds.size,
      leading: history.filter(
        (item) => item.isLeading,
      ).length,
      winning: history.filter(
        (item) => item.isWinning,
      ).length,
    }
  }, [history])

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
          {collaboratorMenuItems.map((item) => {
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
            Ambiente DEV protegido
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

      <main className="collaborator-bid-history-page">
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

              <h1>
                Historial de ofertas
              </h1>

              <p>
                Consulta únicamente tus propias
                ofertas y su estado actual.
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

        <section className="inventory-metrics">
          <article>
            <Gavel size={22} />

            <div>
              <strong>
                {metrics.bids}
              </strong>

              <span>
                Ofertas registradas
              </span>
            </div>
          </article>

          <article>
            <TrendingUp size={22} />

            <div>
              <strong>
                {metrics.auctions}
              </strong>

              <span>
                Subastas participadas
              </span>
            </div>
          </article>

          <article>
            <Trophy size={22} />

            <div>
              <strong>
                {metrics.leading}
              </strong>

              <span>
                Liderando
              </span>
            </div>
          </article>

          <article>
            <PackageCheck size={22} />

            <div>
              <strong>
                {metrics.winning}
              </strong>

              <span>
                Ofertas ganadoras
              </span>
            </div>
          </article>
        </section>

        <section className="collaborator-auctions-toolbar">
          <div>
            <strong>
              Mis participaciones
            </strong>

            <span>
              No se muestran identidades ni ofertas
              individuales de otros participantes.
            </span>
          </div>

          <button
            className="secondary-action-button"
            type="button"
            disabled={isLoading}
            onClick={() => {
              void loadHistory()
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
              size={25}
            />

            <span>
              Consultando tus ofertas…
            </span>
          </div>
        ) : history.length === 0 ? (
          <section className="collaborator-auctions-empty">
            <Gavel size={42} />

            <h2>
              Todavía no has ofertado
            </h2>

            <p>
              Consulta las subastas activas y
              registra tu primera oferta.
            </p>

            <button
              className="primary-button"
              type="button"
              onClick={() =>
                navigate(
                  '/colaborador/subastas',
                )
              }
            >
              Ver subastas activas
            </button>
          </section>
        ) : (
          <section className="collaborator-bid-history-list">
            {history.map((item) => {
              const status =
                getBidStatus(item)

              return (
                <article
                  className="collaborator-bid-history-card"
                  key={item.bid.id}
                >
                  <div className="collaborator-bid-history-heading">
                    <div className="auction-card-icon">
                      <Gavel size={25} />
                    </div>

                    <div>
                      <span>
                        {item.auction?.id ??
                          item.bid.auctionId}
                      </span>

                      <h2>
                        {item.auction?.assetName ??
                          item.bid.assetId}
                      </h2>
                    </div>

                    <span
                      className={
                        status.className
                      }
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="collaborator-bid-history-data">
                    <div>
                      <span>
                        Mi oferta
                      </span>

                      <strong>
                        {formatCurrency(
                          item.bid.amount,
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Importe líder actual
                      </span>

                      <strong>
                        {item.auction
                          ? formatCurrency(
                              item.auction
                                .currentAmount,
                            )
                          : 'No disponible'}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Próxima oferta mínima
                      </span>

                      <strong>
                        {item.auction
                          ? formatCurrency(
                              item.auction
                                .nextMinimumAmount,
                            )
                          : 'No disponible'}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Fecha de mi oferta
                      </span>

                      <strong>
                        {formatDate(
                          item.bid.createdAt,
                        )}
                      </strong>
                    </div>
                  </div>

                  {item.isOutbid &&
                    item.auction?.status ===
                      'ACTIVE' && (
                      <button
                        className="secondary-action-button"
                        type="button"
                        onClick={() =>
                          navigate(
                            '/colaborador/subastas',
                          )
                        }
                      >
                        <TrendingUp size={18} />
                        Volver a ofertar
                      </button>
                    )}

                  {item.isLeading && (
                    <div className="collaborator-bid-state success">
                      <Trophy size={19} />

                      <span>
                        Tu oferta es actualmente la
                        más alta.
                      </span>
                    </div>
                  )}

                  {item.isWinning && (
                    <div className="collaborator-bid-state success">
                      <PackageCheck size={19} />

                      <span>
                        Tu oferta resultó ganadora.
                      </span>
                    </div>
                  )}
                </article>
              )
            })}
          </section>
        )}
      </main>
    </div>
  )
}
