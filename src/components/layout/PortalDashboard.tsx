import {
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gavel,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  ReceiptText,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  useLocation,
  useNavigate,
} from 'react-router-dom'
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
  tone: 'purple' | 'blue' | 'green' | 'amber'
}

const menuByRole: Record<UserRole, MenuItem[]> = {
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
    },
    {
      label: 'Entregas',
      icon: PackageCheck,
    },
    {
      label: 'Auditoría',
      icon: ClipboardList,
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
    },
{
  label: 'Resultados de subastas',
  icon: TrendingUp,
  path: '/contabilidad/subastas',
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
  ],
}

const metricsByRole: Record<UserRole, Metric[]> = {
  COLLABORATOR: [
    {
      label: 'Subastas activas',
      value: '4',
      description: 'Disponibles para ofertar',
      icon: Gavel,
      tone: 'purple',
    },
    {
      label: 'Mis ofertas',
      value: '2',
      description: '1 liderando',
      icon: TrendingUp,
      tone: 'blue',
    },
    {
      label: 'Compras pendientes',
      value: '1',
      description: 'Pendiente de pago',
      icon: ReceiptText,
      tone: 'amber',
    },
    {
      label: 'Compras completadas',
      value: '3',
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
      description: 'Requieren validación de TI',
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
      description: 'Nivel de Servicio notificado',
      icon: FileText,
      tone: 'amber',
    },
  ],
}

const portalNameByRole: Record<UserRole, string> = {
  COLLABORATOR: 'Portal del Colaborador',
  IT: 'Portal Operativo TI',
  ACCOUNTING: 'Portal de Contabilidad',
}

export function PortalDashboard({
  role,
}: PortalDashboardProps) {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (!session) {
    return null
  }

  const menuItems = menuByRole[role]
  const metrics = metricsByRole[role]

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small">
            QX
          </div>

          <div>
            <strong>Qroma Exchange</strong>
            <span>{portalNameByRole[role]}</span>
          </div>
        </div>

        <nav className="sidebar-navigation">
          {menuItems.map((item) => {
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
                  if (item.path) {
                    navigate(item.path)
                  }
                }}
              >
                <Icon size={19} />
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <ShieldCheck size={17} />
          <span>Ambiente DEV protegido</span>
        </div>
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
              aria-label="Notificaciones"
            >
              <Bell size={19} />
              <span className="notification-dot" />
            </button>

            <div className="user-summary">
              <div className="user-avatar">
                {session.displayName.charAt(0)}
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

        <main className="dashboard-content">
          <section className="welcome-panel">
            <div>
              <span className="welcome-label">
                Bienvenido a Qroma Exchange
              </span>

              <h2>
                Hola, {session.displayName}
              </h2>

              <p>
                Consulta las operaciones y acciones
                disponibles para el rol de{' '}
                {session.roleLabel}.
              </p>
            </div>

            <div className="welcome-illustration">
              {role === 'COLLABORATOR' && (
                <Users size={62} />
              )}

              {role === 'IT' && (
                <Boxes size={62} />
              )}

              {role === 'ACCOUNTING' && (
                <ReceiptText size={62} />
              )}
            </div>
          </section>

          <section className="metrics-grid">
            {metrics.map((metric) => {
              const Icon = metric.icon

              return (
                <article
                  className={`metric-card ${metric.tone}`}
                  key={metric.label}
                >
                  <div className="metric-icon">
                    <Icon size={23} />
                  </div>

                  <div className="metric-value">
                    {metric.value}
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

                <button type="button">
                  Ver todo
                </button>
              </div>

              <div className="activity-list">
                <div className="activity-item">
                  <div className="activity-icon purple">
                    <Gavel size={18} />
                  </div>

                  <div>
                    <strong>
                      Subasta SUB-00125 actualizada
                    </strong>

                    <span>
                      Monitor Dell P2419H · Hace 15
                      minutos
                    </span>
                  </div>
                </div>

                <div className="activity-item">
                  <div className="activity-icon green">
                    <CheckCircle2 size={18} />
                  </div>

                  <div>
                    <strong>
                      Inventario sincronizado
                    </strong>

                    <span>
                      128 activos procesados · Hoy
                    </span>
                  </div>
                </div>

                <div className="activity-item">
                  <div className="activity-icon amber">
                    <ReceiptText size={18} />
                  </div>

                  <div>
                    <strong>
                      Operación pendiente de seguimiento
                    </strong>

                    <span>
                      Compra #000125 · Hace 1 hora
                    </span>
                  </div>
                </div>
              </div>
            </article>

            <article className="content-card">
              <div className="card-heading">
                <div>
                  <span>
                    Control operativo
                  </span>

                  <h3>
                    Estado del proceso
                  </h3>
                </div>
              </div>

              <div className="process-list">
                <div>
                  <span>
                    Inventario conectado
                  </span>

                  <strong className="status-success">
                    Preparado
                  </strong>
                </div>

                <div>
                  <span>
                    Subastas activas
                  </span>

                  <strong className="status-info">
                    4 procesos
                  </strong>
                </div>

                <div>
                  <span>
                    Pagos pendientes
                  </span>

                  <strong className="status-warning">
                    2 pendientes
                  </strong>
                </div>

                <div>
                  <span>
                    Última actualización
                  </span>

                  <strong>
                    Hoy, 11:45
                  </strong>
                </div>
              </div>
            </article>
          </section>
        </main>
      </div>
    </div>
  )
}
