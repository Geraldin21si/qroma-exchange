import { SidebarSessionFooter } from './SidebarSessionFooter'
import {
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  PackageCheck,
  PencilLine,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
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
  getCollaboratorDashboardData,
  type CollaboratorActivityItem,
  type CollaboratorDashboardData,
} from '../../services/collaboratorDashboardService'
import {
  getCollaboratorNotifications,
} from '../../services/notificationService'
import { ChatbotAssistant } from '../chatbot/ChatbotAssistant'
import { ProfileEditorModal } from '../profile/ProfileEditorModal'
import { useAuth } from '../../store/AuthContext'
import type { UserRole } from '../../types/auth'

interface PortalDashboardProps {
  role: UserRole
}

interface MenuItem {
  label: string
  icon: typeof LayoutDashboard
  path?: string
}

interface Metric {
  label: string
  value: string
  description: string
  icon: typeof LayoutDashboard
  tone:
    | 'purple'
    | 'blue'
    | 'green'
    | 'amber'
}

interface QuickAction {
  label: string
  description: string
  icon: typeof LayoutDashboard
  path?: string
}

const menuByRole: Record<
  UserRole,
  MenuItem[]
> = {
  COLLABORATOR: [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      path: '/colaborador',
    },
    {
      label: 'Subastas activas',
      icon: Gavel,
      path: '/colaborador/subastas',
    },
    {
      label: 'Historial de ofertas',
      icon: TrendingUp,
      path: '/colaborador/ofertas',
    },
    {
      label: 'Mis compras',
      icon: PackageCheck,
      path: '/colaborador/compras',
    },
    {
      label: 'Facturas y boletas',
      icon: ReceiptText,
      path: '/colaborador/documentos',
    },
    {
      label: 'Notificaciones',
      icon: Bell,
      path: '/colaborador/notificaciones',
    },
  ],

  IT: [
    {
      label: 'Dashboard TI',
      icon: LayoutDashboard,
      path: '/ti',
    },
    {
      label: 'Inventario',
      icon: Boxes,
      path: '/ti/inventario',
    },
    {
      label: 'Publicar subasta',
      icon: Gavel,
      path: '/ti/subastas/nueva',
    },
    {
      label: 'Subastas activas',
      icon: TrendingUp,
      path: '/ti/subastas',
    },
    {
      label: 'Pagos pendientes',
      icon: ReceiptText,
      path: '/ti/pagos',
    },
    {
      label: 'Entregas',
      icon: PackageCheck,
      path: '/ti/entregas',
    },
    {
      label: 'Auditoría',
      icon: ClipboardList,
      path: '/ti/auditoria',
    },
  ],

  ACCOUNTING: [
    {
      label: 'Dashboard contable',
      icon: LayoutDashboard,
      path: '/contabilidad',
    },
    {
      label: 'Inventario valorizado',
      icon: Boxes,
      path: '/contabilidad/inventario',
    },
    {
      label: 'Resultados de subastas',
      icon: TrendingUp,
      path: '/contabilidad/subastas',
    },
    {
      label: 'Pagos validados',
      icon: CheckCircle2,
      path: '/contabilidad/pagos',
    },
    {
      label: 'Comprobantes',
      icon: FileText,
      path: '/contabilidad/comprobantes',
    },
    {
      label: 'Auditoría',
      icon: ShieldCheck,
      path: '/contabilidad/auditoria',
    },
  ],

  SOCIAL_SERVICES: [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      path: '/servicios-sociales',
    },
    {
      label: 'Facturas solicitadas',
      icon: FileText,
      path: '/servicios-sociales/facturas',
    },
    {
      label: 'Facturas emitidas',
      icon: ReceiptText,
      path: '/servicios-sociales/facturas-emitidas',
    },
    {
      label: 'Notificaciones',
      icon: Bell,
      path: '/servicios-sociales/notificaciones',
    },
    {
      label: 'Auditoría',
      icon: ShieldCheck,
      path: '/servicios-sociales/auditoria',
    },
  ],
}

const metricsByRole: Record<
  UserRole,
  Metric[]
> = {
  COLLABORATOR: [
    {
      label: 'Subastas activas',
      value: '0',
      description: 'Disponibles para ofertar',
      icon: Gavel,
      tone: 'purple',
    },
    {
      label: 'Mis ofertas',
      value: '0',
      description: '0 liderando',
      icon: TrendingUp,
      tone: 'blue',
    },
    {
      label: 'Compras pendientes',
      value: '0',
      description: 'Operaciones en proceso',
      icon: ReceiptText,
      tone: 'amber',
    },
    {
      label: 'Compras completadas',
      value: '0',
      description: 'Activos entregados',
      icon: PackageCheck,
      tone: 'green',
    },
  ],

  IT: [
    {
      label: 'Total de activos',
      value: '128',
      description: 'Registrados en inventario',
      icon: Boxes,
      tone: 'blue',
    },
    {
      label: 'Disponibles',
      value: '18',
      description: 'Aptos para evaluación',
      icon: CheckCircle2,
      tone: 'green',
    },
    {
      label: 'En subasta',
      value: '4',
      description: 'Procesos activos',
      icon: Gavel,
      tone: 'purple',
    },
    {
      label: 'Pagos pendientes',
      value: '2',
      description:
        'Requieren validación de TI',
      icon: ReceiptText,
      tone: 'amber',
    },
  ],

  ACCOUNTING: [
    {
      label: 'Activos valorizados',
      value: '34',
      description: 'Con sustento contable',
      icon: Boxes,
      tone: 'blue',
    },
    {
      label: 'Subastas adjudicadas',
      value: '12',
      description: 'Durante el periodo',
      icon: Gavel,
      tone: 'purple',
    },
    {
      label: 'Pagos validados',
      value: '9',
      description: 'Informados por TI',
      icon: CheckCircle2,
      tone: 'green',
    },
    {
      label: 'Comprobantes pendientes',
      value: '3',
      description:
        'Servicios Sociales notificado',
      icon: FileText,
      tone: 'amber',
    },
  ],

  SOCIAL_SERVICES: [
    {
      label: 'Facturas solicitadas',
      value: '1',
      description: 'Pendiente de emisión',
      icon: FileText,
      tone: 'amber',
    },
    {
      label: 'Facturas emitidas',
      value: '0',
      description: 'Durante el periodo',
      icon: ReceiptText,
      tone: 'green',
    },
    {
      label: 'Pagos validados',
      value: '1',
      description:
        'Disponibles para facturar',
      icon: CheckCircle2,
      tone: 'blue',
    },
    {
      label: 'Observaciones',
      value: '0',
      description: 'Documentos por revisar',
      icon: ShieldCheck,
      tone: 'purple',
    },
  ],
}

const quickActionsByRole: Record<
  UserRole,
  QuickAction[]
> = {
  COLLABORATOR: [
    {
      label: 'Explorar subastas',
      description:
        'Consulta los activos disponibles y registra una oferta.',
      icon: Gavel,
      path: '/colaborador/subastas',
    },
    {
      label: 'Revisar mis ofertas',
      description:
        'Consulta las subastas en las que participaste.',
      icon: TrendingUp,
      path: '/colaborador/ofertas',
    },
    {
      label: 'Consultar mis compras',
      description:
        'Revisa pagos, facturas y entregas.',
      icon: PackageCheck,
      path: '/colaborador/compras',
    },
    {
      label: 'Ver notificaciones',
      description:
        'Consulta cambios en tus compras, pagos, facturas y entregas.',
      icon: Bell,
      path: '/colaborador/notificaciones',
    },
  ],

  IT: [
    {
      label: 'Consultar inventario',
      description:
        'Revisa activos, estados y elegibilidad.',
      icon: Boxes,
      path: '/ti/inventario',
    },
    {
      label: 'Publicar subasta',
      description:
        'Configura una nueva publicación.',
      icon: Gavel,
      path: '/ti/subastas/nueva',
    },
    {
      label: 'Gestionar entregas',
      description:
        'Programa y completa entregas.',
      icon: PackageCheck,
      path: '/ti/entregas',
    },
  ],

  ACCOUNTING: [
    {
      label: 'Resultados de subastas',
      description:
        'Consulta adjudicaciones e importes.',
      icon: TrendingUp,
      path: '/contabilidad/subastas',
    },
    {
      label: 'Inventario valorizado',
      description:
        'Consulta activos, valoración y estados.',
      icon: Boxes,
      path: '/contabilidad/inventario',
    },
    {
      label: 'Pagos validados',
      description:
        'Revisa movimientos y reportes financieros.',
      icon: CheckCircle2,
      path: '/contabilidad/pagos',
    },
    {
      label: 'Comprobantes',
      description:
        'Consulta facturas y documentos registrados.',
      icon: FileText,
      path: '/contabilidad/comprobantes',
    },
  ],

  SOCIAL_SERVICES: [
    {
      label: 'Facturas solicitadas',
      description:
        'Atiende las solicitudes pendientes.',
      icon: FileText,
      path: '/servicios-sociales/facturas',
    },
    {
      label: 'Facturas emitidas',
      description:
        'Consulta facturas registradas y disponibles.',
      icon: ReceiptText,
      path: '/servicios-sociales/facturas-emitidas',
    },
    {
      label: 'Notificaciones',
      description:
        'Revisa avisos y requerimientos del área.',
      icon: Bell,
      path: '/servicios-sociales/notificaciones',
    },
    {
      label: 'Auditoría',
      description:
        'Consulta trazabilidad y cambios del área.',
      icon: ShieldCheck,
      path: '/servicios-sociales/auditoria',
    },
  ],
}

const portalNameByRole: Record<
  UserRole,
  string
> = {
  COLLABORATOR:
    'Portal del Colaborador',

  IT:
    'Portal Operativo TI',

  ACCOUNTING:
    'Portal de Contabilidad',

  SOCIAL_SERVICES:
    'Portal de Servicios Sociales',
}

function formatDashboardDate(
  value?: string,
) {
  if (!value) {
    return 'Sin información'
  }

  const date = new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return 'Sin información'
  }

  return date.toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

function getActivityIcon(
  activity:
    CollaboratorActivityItem,
) {
  if (
    activity.type.includes('BID')
  ) {
    return Gavel
  }

  if (
    activity.type.includes('PAYMENT') ||
    activity.type.includes('INVOICE')
  ) {
    return ReceiptText
  }

  return PackageCheck
}

function getActivityTone(
  activity:
    CollaboratorActivityItem,
) {
  if (
    activity.type ===
    'DELIVERY_COMPLETED'
  ) {
    return 'green'
  }

  if (
    activity.type ===
      'PAYMENT_PENDING' ||
    activity.type ===
      'PAYMENT_REPORTED' ||
    activity.type ===
      'INVOICE_REQUESTED'
  ) {
    return 'amber'
  }

  if (
    activity.type ===
    'PURCHASE_CANCELLED'
  ) {
    return 'amber'
  }

  if (
    activity.type ===
    'BID_LEADING'
  ) {
    return 'blue'
  }

  return 'purple'
}

export function PortalDashboard({
  role,
}: PortalDashboardProps) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [
    collaboratorDashboard,
    setCollaboratorDashboard,
  ] = useState<
    CollaboratorDashboardData | null
  >(null)

  const [
    unreadNotificationCount,
    setUnreadNotificationCount,
  ] = useState(0)

  const [
    isLoadingDashboard,
    setIsLoadingDashboard,
  ] = useState(
    role === 'COLLABORATOR',
  )

  const [
    isProfileEditorOpen,
    setIsProfileEditorOpen,
  ] = useState(false)

  const [
    dashboardError,
    setDashboardError,
  ] = useState('')

  const loadCollaboratorDashboard =
    useCallback(async () => {
      if (
        role !== 'COLLABORATOR' ||
        !session
      ) {
        return
      }

      setIsLoadingDashboard(true)
      setDashboardError('')

      try {
        const [
          dashboardData,
          notifications,
        ] = await Promise.all([
          getCollaboratorDashboardData(
            session.email,
          ),

          getCollaboratorNotifications(
            session.email,
          ),
        ])

        setCollaboratorDashboard(
          dashboardData,
        )

        setUnreadNotificationCount(
          notifications.filter(
            (notification) =>
              !notification.isRead,
          ).length,
        )
      } catch (requestError) {
        console.error(
          'No se pudo cargar el dashboard del colaborador:',
          requestError,
        )

        setDashboardError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron consultar los indicadores del colaborador.',
        )
      } finally {
        setIsLoadingDashboard(false)
      }
    }, [
      role,
      session,
    ])

  useEffect(() => {
    if (
      role !== 'COLLABORATOR' ||
      !session
    ) {
      return
    }

    void loadCollaboratorDashboard()
  }, [
    loadCollaboratorDashboard,
    role,
    session,
  ])

  const menuItems = useMemo(
    () => menuByRole[role],
    [role],
  )

  const quickActions = useMemo(
    () => quickActionsByRole[role],
    [role],
  )

  const metrics = useMemo<
    Metric[]
  >(() => {
    if (
      role !== 'COLLABORATOR'
    ) {
      return metricsByRole[role]
    }

    return [
      {
        label: 'Subastas activas',

        value:
          collaboratorDashboard
            ?.activeAuctions
            .toString() ?? '0',

        description:
          'Disponibles para ofertar',

        icon: Gavel,

        tone: 'purple',
      },

      {
        label: 'Mis ofertas',

        value:
          collaboratorDashboard
            ?.participatedAuctions
            .toString() ?? '0',

        description:
          `${
            collaboratorDashboard
              ?.leadingAuctions ?? 0
          } liderando`,

        icon: TrendingUp,

        tone: 'blue',
      },

      {
        label: 'Compras pendientes',

        value:
          collaboratorDashboard
            ?.pendingPurchases
            .toString() ?? '0',

        description:
          (
            collaboratorDashboard
              ?.scheduledDeliveries ?? 0
          ) > 0
            ? `${
                collaboratorDashboard
                  ?.scheduledDeliveries ??
                0
              } con entrega programada`
            : 'Operaciones en proceso',

        icon: ReceiptText,

        tone: 'amber',
      },

      {
        label: 'Compras completadas',

        value:
          collaboratorDashboard
            ?.completedPurchases
            .toString() ?? '0',

        description:
          'Activos entregados',

        icon: PackageCheck,

        tone: 'green',
      },
    ]
  }, [
    collaboratorDashboard,
    role,
  ])

  if (!session) {
    return null
  }

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small">
            QX
          </div>

          <div>
            <strong>
              Qroma Exchange
            </strong>

            <span>
              {portalNameByRole[role]}
            </span>
          </div>
        </div>

        <nav className="sidebar-navigation">
          {menuItems.map((item) => {
            const Icon = item.icon

            const isActive =
              item.path ===
              location.pathname

            const showNotificationCount =
              role === 'COLLABORATOR' &&
              item.label ===
                'Notificaciones' &&
              unreadNotificationCount > 0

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
                  if (item.path) {
                    navigate(item.path)
                  }
                }}
              >
                <Icon size={19} />

                <span>
                  {item.label}
                </span>

                {showNotificationCount && (
                  <span className="sidebar-notification-count">
                    {unreadNotificationCount >
                    99
                      ? '99+'
                      : unreadNotificationCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <SidebarSessionFooter
          onEditProfile={() =>
            setIsProfileEditorOpen(true)
          }
        />
      </aside>

      <div className="portal-content">
        <header className="portal-header">
          <div>
            <span className="portal-label">
              {portalNameByRole[role]}
            </span>

            <h1>Dashboard</h1>
          </div>

          <div className="header-actions">
            {role ===
              'COLLABORATOR' && (
              <button
                className="secondary-action-button"
                type="button"
                disabled={
                  isLoadingDashboard
                }
                onClick={() => {
                  void loadCollaboratorDashboard()
                }}
              >
                {isLoadingDashboard ? (
                  <LoaderCircle
                    className="loading-spinner"
                    size={17}
                  />
                ) : (
                  <RefreshCw size={17} />
                )}

                Actualizar
              </button>
            )}

            <button
              className="secondary-action-button"
              type="button"
              onClick={() =>
                setIsProfileEditorOpen(true)
              }
            >
              <PencilLine size={17} />
              Editar perfil
            </button>

            <div className="header-search">
              <Search size={17} />

              <input
                type="search"
                placeholder="Buscar en Qroma Exchange"
              />
            </div>

            <button
              className="icon-button"
              type="button"
              aria-label={
                unreadNotificationCount > 0
                  ? `Notificaciones: ${unreadNotificationCount} sin leer`
                  : 'Notificaciones'
              }
              title={
                unreadNotificationCount > 0
                  ? `${unreadNotificationCount} notificación${
                      unreadNotificationCount ===
                      1
                        ? ''
                        : 'es'
                    } sin leer`
                  : 'Notificaciones'
              }
              onClick={() => {
                if (
                  role ===
                  'COLLABORATOR'
                ) {
                  navigate(
                    '/colaborador/notificaciones',
                  )
                }
              }}
            >
              <Bell size={19} />

              {role ===
                'COLLABORATOR' &&
                unreadNotificationCount >
                  0 && (
                  <>
                    <span className="notification-dot" />

                    <span className="header-notification-count">
                      {unreadNotificationCount >
                      99
                        ? '99+'
                        : unreadNotificationCount}
                    </span>
                  </>
                )}
            </button>

            <div className="user-summary">
              <div className="user-avatar">
                {session.displayName
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <strong>
                  {session.displayName}
                </strong>

                <span>
                  {session.roleLabel}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="dashboard-content">
          {role ===
            'COLLABORATOR' &&
            dashboardError && (
              <div
                className="inventory-message"
                role="alert"
              >
                <ShieldCheck size={18} />

                <span>
                  {dashboardError}
                </span>

                <button
                  type="button"
                  aria-label="Cerrar error"
                  onClick={() =>
                    setDashboardError('')
                  }
                >
                  ×
                </button>
              </div>
            )}

          <section className="welcome-panel">
            <div>
              <span className="welcome-label">
                Bienvenido a Qroma Exchange
              </span>

              <h2>
                Hola, {session.displayName}
              </h2>

              <p>
                Consulta las operaciones y
                acciones disponibles para el rol
                de {session.roleLabel}.
              </p>
            </div>

            <div className="welcome-illustration">
              {role ===
                'COLLABORATOR' && (
                <Users size={62} />
              )}

              {role === 'IT' && (
                <Boxes size={62} />
              )}

              {role ===
                'ACCOUNTING' && (
                <ReceiptText size={62} />
              )}

              {role ===
                'SOCIAL_SERVICES' && (
                <FileText size={62} />
              )}
            </div>
          </section>

          <section className="metrics-grid">
            {metrics.map((metric) => {
              const Icon = metric.icon

              return (
                <article
                  className={
                    `metric-card ${metric.tone}`
                  }
                  key={metric.label}
                >
                  <div className="metric-icon">
                    <Icon size={23} />
                  </div>

                  <div className="metric-value">
                    {role ===
                      'COLLABORATOR' &&
                    isLoadingDashboard ? (
                      <LoaderCircle
                        className="loading-spinner"
                        size={24}
                      />
                    ) : (
                      metric.value
                    )}
                  </div>

                  <strong>
                    {metric.label}
                  </strong>

                  <span>
                    {metric.description}
                  </span>
                </article>
              )
            })}
          </section>

          <section className="dashboard-grid">
            <article className="content-card">
              <div className="card-heading">
                <div>
                  <span>
                    Últimas actualizaciones
                  </span>

                  <h3>
                    Actividad reciente
                  </h3>
                </div>

                {role ===
                  'COLLABORATOR' && (
                  <button
                    type="button"
                    disabled={
                      isLoadingDashboard
                    }
                    onClick={() => {
                      void loadCollaboratorDashboard()
                    }}
                  >
                    Actualizar
                  </button>
                )}
              </div>

              <div className="activity-list">
                {role ===
                'COLLABORATOR' ? (
                  isLoadingDashboard ? (
                    <div className="auction-list-loading">
                      <LoaderCircle
                        className="loading-spinner"
                        size={23}
                      />

                      <span>
                        Consultando actividad…
                      </span>
                    </div>
                  ) : (
                    collaboratorDashboard
                      ?.recentActivity
                      .length ?? 0
                  ) > 0 ? (
                    collaboratorDashboard
                      ?.recentActivity
                      .map((activity) => {
                        const ActivityIcon =
                          getActivityIcon(
                            activity,
                          )

                        const activityTone =
                          getActivityTone(
                            activity,
                          )

                        return (
                          <div
                            className="activity-item"
                            key={activity.id}
                          >
                            <div
                              className={
                                `activity-icon ${activityTone}`
                              }
                            >
                              <ActivityIcon
                                size={18}
                              />
                            </div>

                            <div className="activity-content">
                              <strong>
                                {
                                  activity.title
                                }
                              </strong>

                              <span>
                                {
                                  activity.description
                                }
                              </span>

                              <small>
                                {formatDashboardDate(
                                  activity.occurredAt,
                                )}
                              </small>
                            </div>
                          </div>
                        )
                      })
                  ) : (
                    <div className="dashboard-empty-state">
                      <PackageCheck
                        size={32}
                      />

                      <strong>
                        Sin actividad reciente
                      </strong>

                      <span>
                        Tus ofertas, compras,
                        facturas y entregas
                        aparecerán aquí.
                      </span>
                    </div>
                  )
                ) : (
                  <div className="dashboard-empty-state">
                    <LayoutDashboard
                      size={32}
                    />

                    <strong>
                      Dashboard pendiente de
                      conexión
                    </strong>

                    <span>
                      Los indicadores de este rol
                      se actualizarán en su etapa
                      correspondiente.
                    </span>
                  </div>
                )}
              </div>
            </article>

            <article className="content-card">
              <div className="card-heading">
                <div>
                  <span>
                    Accesos directos
                  </span>

                  <h3>
                    Acciones disponibles
                  </h3>
                </div>
              </div>

              <div className="dashboard-quick-actions">
                {quickActions.map(
                  (action) => {
                    const ActionIcon =
                      action.icon

                    return (
                      <button
                        type="button"
                        key={action.label}
                        disabled={
                          !action.path
                        }
                        onClick={() => {
                          if (
                            action.path
                          ) {
                            navigate(
                              action.path,
                            )
                          }
                        }}
                      >
                        <div className="quick-action-icon">
                          <ActionIcon
                            size={20}
                          />
                        </div>

                        <div>
                          <strong>
                            {action.label}
                          </strong>

                          <span>
                            {
                              action.description
                            }
                          </span>
                        </div>
                      </button>
                    )
                  },
                )}
              </div>
            </article>
          </section>

          {role ===
            'COLLABORATOR' &&
            collaboratorDashboard && (
              <section className="dashboard-process-summary">
                <article>
                  <ReceiptText size={22} />

                  <div>
                    <strong>
                      {
                        collaboratorDashboard
                          .availableDocuments
                      }
                    </strong>

                    <span>
                      Facturas disponibles
                    </span>
                  </div>
                </article>

                <article>
                  <PackageCheck size={22} />

                  <div>
                    <strong>
                      {
                        collaboratorDashboard
                          .scheduledDeliveries
                      }
                    </strong>

                    <span>
                      Entregas programadas
                    </span>
                  </div>
                </article>

                <article>
                  <Bell size={22} />

                  <div>
                    <strong>
                      {
                        unreadNotificationCount
                      }
                    </strong>

                    <span>
                      Notificaciones sin leer
                    </span>
                  </div>
                </article>

                <article>
                  <RefreshCw size={22} />

                  <div>
                    <strong>
                      Última actualización
                    </strong>

                    <span>
                      {formatDashboardDate(
                        collaboratorDashboard
                          .lastUpdatedAt,
                      )}
                    </span>
                  </div>
                </article>
              </section>
            )}
        </main>
      </div>

      <ProfileEditorModal
        isOpen={isProfileEditorOpen}
        onClose={() => setIsProfileEditorOpen(false)}
      />

      <ChatbotAssistant />
    </div>
  )
}
