import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  CircleAlert,
  FileText,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  TrendingUp,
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
  filterCollaboratorNotifications,
  getCollaboratorNotifications,
  getNotificationDestination,
  getNotificationEventLabel,
  getNotificationSummary,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type CollaboratorNotificationFilter,
} from '../../services/notificationService'
import { useAuth } from '../../store/AuthContext'
import type {
  AppNotification,
  NotificationEventType,
} from '../../types/notification'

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

function formatNotificationDate(
  value: string,
) {
  const date = new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value
  }

  return date.toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

function getNotificationIcon(
  eventType:
    NotificationEventType,
) {
  switch (eventType) {
    case 'BID_OUTBID':
    case 'AUCTION_WON':
    case 'AUCTION_LOST':
    case 'AUCTION_AVAILABLE':
      return Gavel

    case 'PAYMENT_REPORTED':
    case 'PAYMENT_VALIDATED':
    case 'PAYMENT_OBSERVED':
      return ReceiptText

    case 'INVOICE_REQUESTED':
    case 'INVOICE_AVAILABLE':
      return FileText

    case 'DELIVERY_SCHEDULED':
    case 'DELIVERY_COMPLETED':
    case 'PURCHASE_CREATED':
    case 'PURCHASE_COMPLETED':
      return PackageCheck
  }
}

function getNotificationTone(
  eventType:
    NotificationEventType,
) {
  switch (eventType) {
    case 'PAYMENT_VALIDATED':
    case 'AUCTION_WON':
    case 'DELIVERY_COMPLETED':
    case 'PURCHASE_COMPLETED':
      return 'success'

    case 'PAYMENT_OBSERVED':
    case 'BID_OUTBID':
    case 'AUCTION_LOST':
      return 'danger'

    case 'PAYMENT_REPORTED':
    case 'INVOICE_REQUESTED':
    case 'DELIVERY_SCHEDULED':
      return 'warning'

    default:
      return 'information'
  }
}

export function CollaboratorNotificationsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()

  const [
    isSidebarOpen,
    setIsSidebarOpen,
  ] = useState(
    () => window.innerWidth > 900,
  )

  const [
    notifications,
    setNotifications,
  ] = useState<
    AppNotification[]
  >([])

  const [
    selectedFilter,
    setSelectedFilter,
  ] = useState<
    CollaboratorNotificationFilter
  >('ALL')

  const [isLoading, setIsLoading] =
    useState(true)

  const [
    markingNotificationId,
    setMarkingNotificationId,
  ] = useState('')

  const [
    isMarkingAll,
    setIsMarkingAll,
  ] = useState(false)

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const loadNotifications =
    useCallback(async () => {
      if (!session) {
        return
      }

      setIsLoading(true)
      setError('')

      try {
        const storedNotifications =
          await getCollaboratorNotifications(
            session.email,
          )

        setNotifications(
          storedNotifications,
        )
      } catch (requestError) {
        console.error(
          'No se pudieron cargar las notificaciones:',
          requestError,
        )

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron consultar tus notificaciones.',
        )
      } finally {
        setIsLoading(false)
      }
    }, [session])

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications])

  const summary = useMemo(
    () =>
      getNotificationSummary(
        notifications,
      ),
    [notifications],
  )

  const filteredNotifications =
    useMemo(
      () =>
        filterCollaboratorNotifications(
          notifications,
          selectedFilter,
        ),
      [
        notifications,
        selectedFilter,
      ],
    )

  const handleMarkAsRead =
    async (
      notification:
        AppNotification,
    ) => {
      if (
        !session ||
        notification.isRead
      ) {
        return
      }

      setMarkingNotificationId(
        notification.id,
      )

      setError('')

      try {
        const updatedNotification =
          await markNotificationAsRead(
            notification.id,
            session.email,
          )

        setNotifications(
          (currentNotifications) =>
            currentNotifications.map(
              (
                currentNotification,
              ) =>
                currentNotification.id ===
                updatedNotification.id
                  ? updatedNotification
                  : currentNotification,
            ),
        )
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo marcar la notificación como leída.',
        )
      } finally {
        setMarkingNotificationId('')
      }
    }

  const handleMarkAllAsRead =
    async () => {
      if (!session) {
        return
      }

      setIsMarkingAll(true)
      setError('')
      setMessage('')

      try {
        const updatedCount =
          await markAllNotificationsAsRead(
            session.email,
          )

        const readAt =
          new Date().toISOString()

        setNotifications(
          (
            currentNotifications,
          ) =>
            currentNotifications.map(
              (notification) =>
                notification.isRead
                  ? notification
                  : {
                      ...notification,
                      isRead: true,
                      readAt,
                    },
            ),
        )

        setMessage(
          updatedCount > 0
            ? `${updatedCount} notificación${
                updatedCount === 1
                  ? ''
                  : 'es'
              } marcada${
                updatedCount === 1
                  ? ''
                  : 's'
              } como leída${
                updatedCount === 1
                  ? ''
                  : 's'
              }.`
            : 'No tienes notificaciones pendientes.',
        )
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron actualizar las notificaciones.',
        )
      } finally {
        setIsMarkingAll(false)
      }
    }

  const handleOpenNotification =
    async (
      notification:
        AppNotification,
    ) => {
      if (
        !notification.isRead
      ) {
        await handleMarkAsRead(
          notification,
        )
      }

      navigate(
        getNotificationDestination(
          notification,
        ),
      )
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
                  onClick={() => {
                    if (!item.path) {
                      return
                    }

                    navigate(item.path)

                    if (
                      window.innerWidth <=
                      900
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

                  {item.label ===
                    'Notificaciones' &&
                    summary.unread > 0 && (
                      <span className="sidebar-notification-count">
                        {summary.unread > 99
                          ? '99+'
                          : summary.unread}
                      </span>
                    )}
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

      <main className="collaborator-notifications-page">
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
                Notificaciones
              </h1>

              <p>
                Consulta los cambios importantes
                de tus subastas, pagos, facturas,
                compras y entregas.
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
            <Bell size={22} />

            <div>
              <strong>
                {summary.total}
              </strong>

              <span>
                Total de notificaciones
              </span>
            </div>
          </article>

          <article>
            <BellRing size={22} />

            <div>
              <strong>
                {summary.unread}
              </strong>

              <span>
                No leídas
              </span>
            </div>
          </article>

          <article>
            <CheckCheck size={22} />

            <div>
              <strong>
                {summary.read}
              </strong>

              <span>
                Leídas
              </span>
            </div>
          </article>

          <article>
            <PackageCheck size={22} />

            <div>
              <strong>
                {
                  notifications.filter(
                    (notification) =>
                      notification.purchaseId,
                  ).length
                }
              </strong>

              <span>
                Relacionadas con compras
              </span>
            </div>
          </article>
        </section>

        <section className="collaborator-notifications-toolbar">
          <div>
            <strong>
              Centro de notificaciones
            </strong>

            <span>
              Solo puedes consultar las
              notificaciones asociadas a tu
              cuenta.
            </span>
          </div>

          <div className="collaborator-notifications-actions">
            <div
              className="notification-filter-group"
              role="group"
              aria-label="Filtrar notificaciones"
            >
              <button
                type="button"
                className={
                  selectedFilter === 'ALL'
                    ? 'active'
                    : ''
                }
                onClick={() =>
                  setSelectedFilter('ALL')
                }
              >
                Todas
                <span>
                  {summary.total}
                </span>
              </button>

              <button
                type="button"
                className={
                  selectedFilter ===
                  'UNREAD'
                    ? 'active'
                    : ''
                }
                onClick={() =>
                  setSelectedFilter(
                    'UNREAD',
                  )
                }
              >
                No leídas
                <span>
                  {summary.unread}
                </span>
              </button>

              <button
                type="button"
                className={
                  selectedFilter ===
                  'READ'
                    ? 'active'
                    : ''
                }
                onClick={() =>
                  setSelectedFilter('READ')
                }
              >
                Leídas
                <span>
                  {summary.read}
                </span>
              </button>
            </div>

            <button
              className="secondary-action-button"
              type="button"
              disabled={isLoading}
              onClick={() => {
                void loadNotifications()
              }}
            >
              <RefreshCw size={17} />
              Actualizar
            </button>

            <button
              className="primary-button"
              type="button"
              disabled={
                isMarkingAll ||
                summary.unread === 0
              }
              onClick={() => {
                void handleMarkAllAsRead()
              }}
            >
              {isMarkingAll ? (
                <LoaderCircle
                  className="loading-spinner"
                  size={17}
                />
              ) : (
                <CheckCheck size={17} />
              )}

              Marcar todas como leídas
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
              Consultando tus
              notificaciones…
            </span>
          </div>
        ) : filteredNotifications.length ===
          0 ? (
          <section className="collaborator-auctions-empty">
            <Bell size={43} />

            <h2>
              No hay notificaciones
            </h2>

            <p>
              No existen notificaciones para
              el filtro seleccionado.
            </p>
          </section>
        ) : (
          <section className="collaborator-notification-list">
            {filteredNotifications.map(
              (notification) => {
                const Icon =
                  getNotificationIcon(
                    notification.eventType,
                  )

                const tone =
                  getNotificationTone(
                    notification.eventType,
                  )

                const isMarking =
                  markingNotificationId ===
                  notification.id

                return (
                  <article
                    className={
                      notification.isRead
                        ? 'collaborator-notification-card read'
                        : 'collaborator-notification-card unread'
                    }
                    key={notification.id}
                  >
                    <div
                      className={
                        `collaborator-notification-icon ${tone}`
                      }
                    >
                      <Icon size={22} />
                    </div>

                    <div className="collaborator-notification-content">
                      <div className="collaborator-notification-heading">
                        <div>
                          <span>
                            {getNotificationEventLabel(
                              notification.eventType,
                            )}
                          </span>

                          <h2>
                            {
                              notification.title
                            }
                          </h2>
                        </div>

                        {!notification.isRead && (
                          <span className="unread-notification-indicator">
                            Nueva
                          </span>
                        )}
                      </div>

                      <p>
                        {notification.message}
                      </p>

                      <div className="collaborator-notification-metadata">
                        <span>
                          {formatNotificationDate(
                            notification.createdAt,
                          )}
                        </span>

                        {notification.purchaseId && (
                          <span>
                            Compra:{' '}
                            {
                              notification.purchaseId
                            }
                          </span>
                        )}

                        {notification.auctionId && (
                          <span>
                            Subasta:{' '}
                            {
                              notification.auctionId
                            }
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="collaborator-notification-card-actions">
                      {!notification.isRead && (
                        <button
                          className="secondary-action-button"
                          type="button"
                          disabled={isMarking}
                          onClick={() => {
                            void handleMarkAsRead(
                              notification,
                            )
                          }}
                        >
                          {isMarking ? (
                            <LoaderCircle
                              className="loading-spinner"
                              size={16}
                            />
                          ) : (
                            <Check size={16} />
                          )}

                          Marcar como leída
                        </button>
                      )}

                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => {
                          void handleOpenNotification(
                            notification,
                          )
                        }}
                      >
                        Abrir
                      </button>
                    </div>
                  </article>
                )
              },
            )}
          </section>
        )}
      </main>
    </div>
  )
}
