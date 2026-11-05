import { SidebarSessionFooter } from './SidebarSessionFooter'
import {
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gavel,
  LayoutDashboard,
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
    },
    {
      label: 'Notificaciones',
      icon: Bell,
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
      description: 'Servicios Sociales notificado',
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
      description: 'Disponibles para facturar',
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

const portalNameByRole: Record<UserRole, string> = {
  COLLABORATOR: 'Portal del Colaborador',
  IT: 'Portal Operativo TI',
  ACCOUNTING: 'Portal de Contabilidad',
  SOCIAL_SERVICES:
    'Portal de Servicios Sociales',
}

export function PortalDashboard({
  role,
}: PortalDashboardProps) {
const { session } = useAuth()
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
            <span>
              {portalNameByRole[role]}
            </span>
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

        <SidebarSessionFooter />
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

                  <h3>Actividad reciente</h3>
                </div>

                <button type="button">
                  Ver todo
                </button>
              </div>

              <div className="activity-list">
                <div className="activity-item">
                  <div className="activity-icon purple">
                    {role ===
                    'SOCIAL_SERVICES' ? (
                      <FileText size={18} />
                    ) : (
                      <Gavel size={18} />
                    )}
                  </div>

                  <div>
                    <strong>
                      {role ===
                      'SOCIAL_SERVICES'
                        ? 'Nueva factura solicitada'
                        : 'Subasta SUB-00125 actualizada'}
                    </strong>

                    <span>
                      {role ===
                      'SOCIAL_SERVICES'
                        ? 'Compra pendiente de facturación'
                        : 'Monitor Dell P2419H · Hace 15 minutos'}
                    </span>
                  </div>
                </div>

                <div className="activity-item">
                  <div className="activity-icon green">
                    <CheckCircle2 size={18} />
                  </div>

                  <div>
                    <strong>
                      {role ===
                      'SOCIAL_SERVICES'
                        ? 'Pago validado por TI'
                        : 'Inventario sincronizado'}
                    </strong>

                    <span>
                      {role ===
                      'SOCIAL_SERVICES'
                        ? 'Disponible para emitir factura'
                        : '128 activos procesados · Hoy'}
                    </span>
                  </div>
                </div>

                <div className="activity-item">
                  <div className="activity-icon amber">
                    <ReceiptText size={18} />
                  </div>

                  <div>
                    <strong>
                      Operación pendiente de
                      seguimiento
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
                    {role ===
                    'SOCIAL_SERVICES'
                      ? 'Solicitudes conectadas'
                      : 'Inventario conectado'}
                  </span>

                  <strong className="status-success">
                    Preparado
                  </strong>
                </div>

                <div>
                  <span>
                    {role ===
                    'SOCIAL_SERVICES'
                      ? 'Facturas solicitadas'
                      : 'Subastas activas'}
                  </span>

                  <strong className="status-info">
                    {role ===
                    'SOCIAL_SERVICES'
                      ? '1 pendiente'
                      : '4 procesos'}
                  </strong>
                </div>

                <div>
                  <span>
                    {role ===
                    'SOCIAL_SERVICES'
                      ? 'Facturas emitidas'
                      : 'Pagos pendientes'}
                  </span>

                  <strong className="status-warning">
                    {role ===
                    'SOCIAL_SERVICES'
                      ? '0 emitidas'
                      : '2 pendientes'}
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
