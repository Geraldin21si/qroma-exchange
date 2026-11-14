import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import {
  Bell,
  CalendarClock,
  CircleAlert,
  Gavel,
  ImageOff,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Timer,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import {
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  getActiveAuctions,
  placeBid,
} from '../../services/auctionService'
import { useAuth } from '../../store/AuthContext'
import type { Auction } from '../../types/auction'

interface CollaboratorMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

interface AuctionImageProps {
  auction: Auction
  variant?: 'card' | 'detail'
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
      icon: PackageCheck,
      path: '/colaborador/compras',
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

function getRemainingTime(
  endAt: string,
  currentTime: number,
) {
  const difference =
    new Date(endAt).getTime() -
    currentTime

  if (difference <= 0) {
    return 'Finalizada'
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

  const minutes =
    totalMinutes % 60

  if (days > 0) {
    return `${days} d ${hours} h ${minutes} min`
  }

  if (hours > 0) {
    return `${hours} h ${minutes} min`
  }

  return `${Math.max(minutes, 1)} min`
}

function AuctionImage({
  auction,
  variant = 'card',
}: AuctionImageProps) {
  const [imageFailed, setImageFailed] =
    useState(false)

  const className =
    variant === 'detail'
      ? 'auction-detail-image'
      : 'auction-listing-image'

  if (!auction.imageUrl || imageFailed) {
    return (
      <div className={className}>
        <div className="auction-listing-image-placeholder">
          <ImageOff size={34} />

          <span>
            {imageFailed
              ? 'No se pudo cargar la fotografía'
              : 'Fotografía no disponible'}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <img
        src={auction.imageUrl}
        alt={`Fotografía de ${auction.assetName}`}
        loading={
          variant === 'card'
            ? 'lazy'
            : 'eager'
        }
        onError={() => {
          setImageFailed(true)
        }}
      />
    </div>
  )
}

export function CollaboratorAuctionsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()

  const [
    isSidebarOpen,
    setIsSidebarOpen,
  ] = useState(
    () => window.innerWidth > 900,
  )

  const [auctions, setAuctions] =
    useState<Auction[]>([])

  const [
    selectedAuction,
    setSelectedAuction,
  ] = useState<Auction | null>(null)

  const [bidAmount, setBidAmount] =
    useState('')

  const [isLoading, setIsLoading] =
    useState(true)

  const [
    isSubmittingBid,
    setIsSubmittingBid,
  ] = useState(false)

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [currentTime, setCurrentTime] =
    useState(Date.now())

  const loadAuctions =
    useCallback(async () => {
      setIsLoading(true)
      setError('')

      try {
        const activeAuctions =
          await getActiveAuctions()

        setAuctions(activeAuctions)

        setSelectedAuction(
          (currentAuction) => {
            if (!currentAuction) {
              return null
            }

            return (
              activeAuctions.find(
                (auction) =>
                  auction.id ===
                  currentAuction.id,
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
          'No se pudieron consultar las subastas activas.',
        )
      } finally {
        setIsLoading(false)
      }
    }, [])

  useEffect(() => {
    void loadAuctions()
  }, [loadAuctions])

  useEffect(() => {
    const clockId =
      window.setInterval(() => {
        setCurrentTime(Date.now())
      }, 30_000)

    return () => {
      window.clearInterval(clockId)
    }
  }, [])

  useEffect(() => {
    const refreshId =
      window.setInterval(() => {
        void loadAuctions()
      }, 15_000)

    return () => {
      window.clearInterval(refreshId)
    }
  }, [loadAuctions])

  const metrics = useMemo(() => {
    return {
      active: auctions.length,

      leading: auctions.filter(
        (auction) =>
          auction.currentWinnerUserId ===
          session?.email,
      ).length,

      withBids: auctions.filter(
        (auction) =>
          auction.bidCount > 0,
      ).length,

      endingSoon: auctions.filter(
        (auction) => {
          const remaining =
            new Date(
              auction.endAt,
            ).getTime() - currentTime

          return (
            remaining > 0 &&
            remaining <= 60 * 60_000
          )
        },
      ).length,
    }
  }, [
    auctions,
    currentTime,
    session?.email,
  ])

  const openBidModal = (
    auction: Auction,
  ) => {
    setSelectedAuction(auction)

    setBidAmount(
      auction.nextMinimumAmount.toFixed(2),
    )

    setError('')
    setMessage('')
  }

  const closeBidModal = () => {
    if (isSubmittingBid) {
      return
    }

    setSelectedAuction(null)
    setBidAmount('')
    setError('')
  }

  const handleBidSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')
    setMessage('')

    if (!session || !selectedAuction) {
      setError(
        'La sesión ha finalizado. Inicia sesión nuevamente.',
      )

      return
    }

    if (session.role !== 'COLLABORATOR') {
      setError(
        'Solo los colaboradores pueden registrar ofertas.',
      )

      return
    }

    const numericBidAmount =
      Number(bidAmount)

    if (
      !Number.isFinite(
        numericBidAmount,
      ) ||
      numericBidAmount <= 0
    ) {
      setError(
        'Introduce un importe de oferta válido.',
      )

      return
    }

    if (
      numericBidAmount <
      selectedAuction.nextMinimumAmount
    ) {
      setError(
        `La oferta mínima requerida es ${formatCurrency(
          selectedAuction.nextMinimumAmount,
        )}.`,
      )

      return
    }

    setIsSubmittingBid(true)

    try {
      const bidResult =
        await placeBid(
          {
            auctionId:
              selectedAuction.id,
            amount:
              numericBidAmount,
          },
          session,
        )

      setMessage(
        `Oferta aceptada por ${formatCurrency(
          bidResult.acceptedAmount,
        )}. Ahora estás liderando la subasta.`,
      )

      setSelectedAuction(null)
      setBidAmount('')

      await loadAuctions()
    } catch (requestError) {
      console.error(
        'No se pudo registrar la oferta:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la oferta.',
      )

      await loadAuctions()
    } finally {
      setIsSubmittingBid(false)
    }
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
              <strong>
                Qroma Exchange
              </strong>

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
                      setIsSidebarOpen(
                        false,
                      )
                    }
                  }}
                >
                  <Icon size={19} />

                  <span>
                    {item.label}
                  </span>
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

      <main className="collaborator-auctions-page">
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
              aria-expanded={
                isSidebarOpen
              }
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
                Subastas activas
              </h1>

              <p>
                Consulta los equipos disponibles,
                revisa sus fotografías y registra
                una oferta válida.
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

        {error && !selectedAuction && (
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
            <Trophy size={18} />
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
            <Gavel size={22} />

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
                {metrics.leading}
              </strong>

              <span>Liderando</span>
            </div>
          </article>

          <article>
            <TrendingUp size={22} />

            <div>
              <strong>
                {metrics.withBids}
              </strong>

              <span>Con ofertas</span>
            </div>
          </article>

          <article>
            <Timer size={22} />

            <div>
              <strong>
                {metrics.endingSoon}
              </strong>

              <span>
                Finalizan pronto
              </span>
            </div>
          </article>
        </section>

        <section className="collaborator-auctions-toolbar">
          <div>
            <strong>
              Catálogo disponible
            </strong>

            <span>
              La información de otros
              participantes permanece protegida.
            </span>
          </div>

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
        </section>

        {isLoading ? (
          <div className="auction-list-loading">
            <LoaderCircle
              className="loading-spinner"
              size={26}
            />

            <span>
              Consultando subastas activas…
            </span>
          </div>
        ) : auctions.length === 0 ? (
          <section className="collaborator-auctions-empty">
            <Gavel size={42} />

            <h2>
              No hay subastas activas
            </h2>

            <p>
              Vuelve a consultar más tarde
              para revisar nuevas publicaciones.
            </p>
          </section>
        ) : (
          <section className="collaborator-auction-grid">
            {auctions.map((auction) => {
              const isLeading =
                auction.currentWinnerUserId ===
                session?.email

              return (
                <article
                  className="collaborator-auction-card"
                  key={auction.id}
                >
                  <AuctionImage
                    auction={auction}
                  />

                  <div className="collaborator-auction-card-content">
                    <div className="collaborator-auction-card-heading">
                      <div className="auction-card-icon">
                        <PackageCheck
                          size={29}
                        />
                      </div>

                      <div>
                        <span>
                          {auction.assetCode ??
                            auction.assetId}
                        </span>

                        <h2>
                          {auction.assetName}
                        </h2>
                      </div>

                      {isLeading && (
                        <span className="status-chip success">
                          Liderando
                        </span>
                      )}
                    </div>

                    <div className="collaborator-auction-values">
                      <div>
                        <span>
                          Importe actual
                        </span>

                        <strong>
                          {formatCurrency(
                            auction.currentAmount,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Próxima oferta mínima
                        </span>

                        <strong>
                          {formatCurrency(
                            auction.nextMinimumAmount,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Incremento mínimo
                        </span>

                        <strong>
                          {formatCurrency(
                            auction.minimumIncrement,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Número de ofertas
                        </span>

                        <strong>
                          {auction.bidCount}
                        </strong>
                      </div>
                    </div>

                    <div className="collaborator-auction-period">
                      <CalendarClock
                        size={19}
                      />

                      <div>
                        <strong>
                          Tiempo restante
                        </strong>

                        <span>
                          {getRemainingTime(
                            auction.endAt,
                            currentTime,
                          )}
                        </span>

                        <small>
                          Cierre:{' '}
                          {formatDate(
                            auction.endAt,
                          )}
                        </small>
                      </div>
                    </div>

                    {auction.observations && (
                      <p className="collaborator-auction-observations">
                        {auction.observations}
                      </p>
                    )}

                    <button
                      className="primary-button collaborator-bid-button"
                      type="button"
                      disabled={isLeading}
                      onClick={() =>
                        openBidModal(
                          auction,
                        )
                      }
                    >
                      {isLeading ? (
                        <>
                          <Trophy size={18} />
                          Tu oferta está liderando
                        </>
                      ) : (
                        <>
                          <Gavel size={18} />
                          Registrar oferta
                        </>
                      )}
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </main>

      {selectedAuction && (
        <div className="asset-modal-backdrop">
          <section
            className="collaborator-bid-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bid-modal-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Registrar oferta
                </span>

                <h2 id="bid-modal-title">
                  {selectedAuction.assetName}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar formulario"
                disabled={isSubmittingBid}
                onClick={closeBidModal}
              >
                <X size={21} />
              </button>
            </div>

            <AuctionImage
              auction={selectedAuction}
              variant="detail"
            />

            <div className="collaborator-bid-summary">
              <div>
                <span>
                  Importe actual
                </span>

                <strong>
                  {formatCurrency(
                    selectedAuction.currentAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Incremento mínimo
                </span>

                <strong>
                  {formatCurrency(
                    selectedAuction.minimumIncrement,
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Oferta mínima requerida
                </span>

                <strong>
                  {formatCurrency(
                    selectedAuction.nextMinimumAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Tiempo restante
                </span>

                <strong>
                  {getRemainingTime(
                    selectedAuction.endAt,
                    currentTime,
                  )}
                </strong>
              </div>
            </div>

            <form
              className="collaborator-bid-form"
              onSubmit={handleBidSubmit}
            >
              <label htmlFor="bid-amount">
                Importe de tu oferta
              </label>

              <div className="auction-money-input">
                <span>S/</span>

                <input
                  id="bid-amount"
                  type="number"
                  min={
                    selectedAuction
                      .nextMinimumAmount
                  }
                  step="0.01"
                  value={bidAmount}
                  disabled={isSubmittingBid}
                  onChange={(event) => {
                    setBidAmount(
                      event.target.value,
                    )

                    setError('')
                  }}
                />
              </div>

              <small className="auction-field-help">
                Debes ofrecer como mínimo{' '}
                {formatCurrency(
                  selectedAuction
                    .nextMinimumAmount,
                )}
                .
              </small>

              {error && (
                <div
                  className="auction-form-message error"
                  role="alert"
                >
                  <CircleAlert
                    size={19}
                  />

                  <span>{error}</span>
                </div>
              )}

              <div className="collaborator-bid-notice">
                <ShieldCheck size={20} />

                <p>
                  Al confirmar, la oferta quedará
                  registrada. El resto de
                  participantes no verá el nombre
                  ni el correo de tu cuenta.
                </p>
              </div>

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  disabled={isSubmittingBid}
                  onClick={closeBidModal}
                >
                  Cancelar
                </button>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={isSubmittingBid}
                >
                  {isSubmittingBid ? (
                    <>
                      <LoaderCircle
                        className="loading-spinner"
                        size={18}
                      />
                      Registrando…
                    </>
                  ) : (
                    <>
                      <Gavel size={18} />
                      Confirmar oferta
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
