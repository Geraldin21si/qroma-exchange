import {
  CalendarClock,
  CircleAlert,
  Eye,
  Gavel,
  ImageOff,
  LoaderCircle,
  Menu,
  Plus,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react'
import {
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import {
  closeAuction,
  getAuctionBids,
  synchronizeAuctionStatuses,
} from '../../services/auctionService'
import { useAuth } from '../../store/AuthContext'
import type {
  Auction,
  AuctionBid,
  AuctionStatus,
} from '../../types/auction'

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

interface TiAuctionImageProps {
  auction: Auction
  variant?: 'thumbnail' | 'detail'
}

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
      dateStyle: 'short',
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

  if (status === 'SCHEDULED') {
    return 'status-chip warning'
  }

  if (
    status === 'DESERTED' ||
    status === 'CANCELLED'
  ) {
    return 'status-chip danger'
  }

  return 'status-chip warning'
}

function TiAuctionImage({
  auction,
  variant = 'thumbnail',
}: TiAuctionImageProps) {
  const [imageFailed, setImageFailed] =
    useState(false)

  const hasImage =
    Boolean(auction.imageUrl) &&
    !imageFailed

  if (variant === 'detail') {
    return (
      <div className="ti-auction-detail-image">
        {hasImage ? (
          <img
            src={auction.imageUrl}
            alt={`Fotografía de ${auction.assetName}`}
            loading="eager"
            onError={() =>
              setImageFailed(true)
            }
          />
        ) : (
          <div className="ti-auction-image-placeholder">
            <ImageOff size={34} />

            <span>
              {imageFailed
                ? 'No se pudo cargar la fotografía'
                : 'Fotografía no disponible'}
            </span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="ti-auction-thumbnail">
      {hasImage ? (
        <img
          src={auction.imageUrl}
          alt={`Fotografía de ${auction.assetName}`}
          loading="lazy"
          onError={() =>
            setImageFailed(true)
          }
        />
      ) : (
        <div className="ti-auction-thumbnail-placeholder">
          <ImageOff size={20} />
          <span>Sin foto</span>
        </div>
      )}
    </div>
  )
}

export function AuctionsManagementPage() {
  const navigate = useNavigate()
  const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [auctions, setAuctions] =
    useState<Auction[]>([])

  const [
    selectedAuction,
    setSelectedAuction,
  ] = useState<Auction | null>(null)

  const [
    selectedAuctionBids,
    setSelectedAuctionBids,
  ] = useState<AuctionBid[]>([])

  const [statusFilter, setStatusFilter] =
    useState<string>('ALL')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isLoadingBids, setIsLoadingBids] =
    useState(false)

  const [isClosing, setIsClosing] =
    useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadAuctions = async () => {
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
        'No se pudieron consultar las subastas en Firestore.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadAuctions()
  }, [])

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
    return {
      total: auctions.length,

      active: auctions.filter(
        (auction) =>
          auction.status === 'ACTIVE',
      ).length,

      scheduled: auctions.filter(
        (auction) =>
          auction.status === 'SCHEDULED',
      ).length,

      awarded: auctions.filter(
        (auction) =>
          auction.status === 'AWARDED',
      ).length,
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
      const bids =
        await getAuctionBids(
          auction.id,
        )

      setSelectedAuctionBids(bids)
    } catch (requestError) {
      console.error(
        'No se pudieron cargar las ofertas:',
        requestError,
      )

      setError(
        'No se pudo consultar el historial de ofertas.',
      )
    } finally {
      setIsLoadingBids(false)
    }
  }

  const handleCloseAuction = async () => {
    if (!selectedAuction || !session) {
      return
    }

    setIsClosing(true)
    setError('')

    try {
      const closedAuction =
        await closeAuction(
          selectedAuction.id,
          session,
        )

      setSelectedAuction(
        closedAuction,
      )

      setAuctions(
        (currentAuctions) =>
          currentAuctions.map(
            (auction) =>
              auction.id ===
              closedAuction.id
                ? closedAuction
                : auction,
          ),
      )

      setMessage(
        closedAuction.status ===
          'AWARDED'
          ? `La subasta fue adjudicada automáticamente por ${formatCurrency(
              closedAuction.winningAmount ??
                0,
            )}.`
          : 'La subasta finalizó sin ofertas y quedó desierta.',
      )
    } catch (requestError) {
      console.error(
        'No se pudo cerrar la subasta:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cerrar la subasta.',
      )
    } finally {
      setIsClosing(false)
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

      <main className="auctions-management-page">
        <header className="auctions-management-header">
          <div className="create-auction-title-row">
            <button
              className="inventory-menu-button"
              type="button"
              aria-label="Mostrar u ocultar menú"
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
                Portal Operativo TI
              </span>

              <h1>Subastas activas</h1>

              <p>
                Consulta las fotografías, el
                estado, las ofertas y los
                resultados de las subastas
                internas.
              </p>
            </div>
          </div>

          <div className="auctions-header-actions">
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

            <button
              className="primary-button"
              type="button"
              onClick={() =>
                navigate(
                  '/ti/subastas/nueva',
                )
              }
            >
              <Plus size={18} />
              Nueva subasta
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
                {metrics.total}
              </strong>
              <span>Total de subastas</span>
            </div>
          </article>

          <article>
            <Users size={22} />

            <div>
              <strong>
                {metrics.active}
              </strong>
              <span>Activas</span>
            </div>
          </article>

          <article>
            <CalendarClock size={22} />

            <div>
              <strong>
                {metrics.scheduled}
              </strong>
              <span>Programadas</span>
            </div>
          </article>

          <article>
            <Trophy size={22} />

            <div>
              <strong>
                {metrics.awarded}
              </strong>
              <span>Adjudicadas</span>
            </div>
          </article>
        </section>

        <section className="inventory-panel">
          <div className="inventory-toolbar">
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
          </div>

          {isLoading ? (
            <div className="auction-list-loading">
              <LoaderCircle
                className="loading-spinner"
                size={25}
              />

              <span>
                Consultando subastas…
              </span>
            </div>
          ) : (
            <div className="inventory-table-wrapper">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Fotografía</th>
                    <th>Subasta</th>
                    <th>Activo</th>
                    <th>Estado</th>
                    <th>Importe actual</th>
                    <th>Incremento</th>
                    <th>Ofertas</th>
                    <th>Cierre</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAuctions.map(
                    (auction) => (
                      <tr key={auction.id}>
                        <td>
                          <TiAuctionImage
                            auction={auction}
                          />
                        </td>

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
                              auction.currentAmount,
                            )}
                          </strong>

                          <span>
                            Próxima:{' '}
                            {formatCurrency(
                              auction.nextMinimumAmount,
                            )}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {formatCurrency(
                              auction.minimumIncrement,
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
                            {formatDate(
                              auction.endAt,
                            )}
                          </strong>
                        </td>

                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              title="Ver detalle e historial"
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

              {filteredAuctions.length ===
                0 && (
                <div className="inventory-empty">
                  No existen subastas para el
                  filtro seleccionado.
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {selectedAuction && (
        <div className="asset-modal-backdrop">
          <section
            className="auction-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auction-history-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Historial completo de TI
                </span>

                <h2 id="auction-history-title">
                  {selectedAuction.assetName}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar historial"
                disabled={isClosing}
                onClick={() =>
                  setSelectedAuction(null)
                }
              >
                ×
              </button>
            </div>

            <TiAuctionImage
              auction={selectedAuction}
              variant="detail"
            />

            <div className="auction-history-summary">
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
                <span>
                  Importe líder
                </span>

                <strong>
                  {formatCurrency(
                    selectedAuction.currentAmount,
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Total de ofertas
                </span>

                <strong>
                  {selectedAuction.bidCount}
                </strong>
              </div>
            </div>

            <div className="auction-bids-section">
              <div className="import-issues-heading">
                <strong>
                  Historial de ofertas
                </strong>

                <span>
                  Visible únicamente para TI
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
                  Esta subasta todavía no tiene
                  ofertas.
                </div>
              ) : (
                <div className="auction-bids-list">
                  {selectedAuctionBids.map(
                    (bid) => (
                      <article key={bid.id}>
                        <div>
                          <strong>
                            {
                              bid.bidderDisplayName
                            }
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
                              'LEADING' ||
                            bid.status ===
                              'WINNING'
                              ? 'status-chip success'
                              : 'status-chip warning'
                          }
                        >
                          {bid.status}
                        </span>
                      </article>
                    ),
                  )}
                </div>
              )}
            </div>

            <div className="asset-modal-actions">
              <button
                className="secondary-action-button"
                type="button"
                disabled={isClosing}
                onClick={() =>
                  setSelectedAuction(null)
                }
              >
                Cerrar
              </button>

              <button
                className="primary-button"
                type="button"
                disabled={
                  isClosing ||
                  new Date(
                    selectedAuction.endAt,
                  ).getTime() >
                    Date.now() ||
                  selectedAuction.status ===
                    'AWARDED' ||
                  selectedAuction.status ===
                    'DESERTED' ||
                  selectedAuction.status ===
                    'CANCELLED'
                }
                onClick={() => {
                  void handleCloseAuction()
                }}
              >
                {isClosing
                  ? 'Cerrando…'
                  : 'Ejecutar cierre'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
