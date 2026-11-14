import {
  Bell,
  CheckCircle2,
  CircleAlert,
  FileText,
  LayoutDashboard,
  Menu,
  ReceiptText,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore'
import {
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import { db } from '../../config/firebase'
import { getInvoices } from '../../services/invoiceService'
import { useAuth } from '../../store/AuthContext'
import type { AuditLog } from '../../types/audit'
import type { Invoice } from '../../types/purchase'
import type { AppNotification } from '../../types/notification'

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

  return new Date(value).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function getSocialServicesMenuItems() {
  return [
    {
      label: 'Dashboard',
      path: '/servicios-sociales',
      icon: LayoutDashboard,
    },
    {
      label: 'Facturas solicitadas',
      path: '/servicios-sociales/facturas',
      icon: FileText,
    },
    {
      label: 'Facturas emitidas',
      path: '/servicios-sociales/facturas-emitidas',
      icon: ReceiptText,
    },
    {
      label: 'Notificaciones',
      path: '/servicios-sociales/notificaciones',
      icon: Bell,
    },
    {
      label: 'Auditoría',
      path: '/servicios-sociales/auditoria',
      icon: ShieldCheck,
    },
  ]
}

function SocialServicesShell({
  title,
  subtitle,
  children,
  description,
}: {
  title: string
  subtitle: string
  description: string
  children: ReactNode
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 900)

  const menuItems = getSocialServicesMenuItems()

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
        aria-label="Menú de Servicios Sociales"
      >
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">QX</div>
            <div>
              <strong>Qroma Exchange</strong>
              <span>Portal de Servicios Sociales</span>
            </div>
          </div>
          <button
            className="inventory-sidebar-close"
            type="button"
            aria-label="Cerrar menú lateral"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-navigation">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = item.path === location.pathname

            return (
              <button
                key={item.label}
                type="button"
                className={isActive ? 'navigation-item active' : 'navigation-item'}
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

        <SidebarSessionFooter />
      </aside>

      {isSidebarOpen && (
        <button
          className="inventory-sidebar-overlay"
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="accounting-auctions-page">
        <header className="accounting-auctions-header">
          <div className="create-auction-title-row">
            <button
              className="inventory-menu-button"
              type="button"
              aria-label={isSidebarOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen((currentValue) => !currentValue)}
            >
              <Menu size={22} />
            </button>

            <div>
              <span>Portal de Servicios Sociales</span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
          </div>

          <div className="accounting-user-actions">
            <div>
              <strong>{session?.displayName}</strong>
              <span>{session?.roleLabel}</span>
            </div>
          </div>
        </header>

        <section className="inventory-introduction" style={{ marginTop: '0.5rem' }}>
          <div
            className="accounting-readonly-banner"
            style={{ borderRadius: '22px', padding: '1.8rem 2rem', marginBottom: '1.5rem' }}
          >
            <span className="inventory-eyebrow">GESTIÓN DE SERVICIOS SOCIALES</span>
            <h2 style={{ margin: '0.8rem 0 0.4rem', fontSize: '2.2rem' }}>{description}</h2>
          </div>
        </section>

        {children}
      </main>
    </div>
  )
}

export function SocialServicesIssuedInvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadInvoices = async () => {
      setIsLoading(true)
      setError('')

      try {
        const data = await getInvoices()
        const issuedInvoices = data.filter(
          (invoice) => invoice.status === 'AVAILABLE' || invoice.status === 'ISSUED',
        )

        setInvoices(issuedInvoices)
      } catch (requestError) {
        console.error('No se pudieron consultar las facturas emitidas:', requestError)
        setError('No se pudieron consultar las facturas emitidas desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadInvoices()
  }, [])

  const metrics = useMemo(
    () => ({
      total: invoices.length,
      totalAmount: invoices.reduce((total, invoice) => total + (invoice.amount ?? 0), 0),
      pending: invoices.filter((invoice) => invoice.status === 'AVAILABLE').length,
    }),
    [invoices],
  )

  return (
    <SocialServicesShell
      title="Facturas emitidas"
      subtitle="Consulta y valida las facturas registradas para los pagos ya validados."
      description="Seguimiento documental y emisión de comprobantes oficiales para los colaboradores."
    >
      {error && (
        <div className="inventory-message" role="alert">
          <CircleAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className="inventory-metrics">
        <article>
          <ReceiptText size={22} />
          <div>
            <strong>{metrics.total}</strong>
            <span>Facturas emitidas</span>
          </div>
        </article>

        <article>
          <CheckCircle2 size={22} />
          <div>
            <strong>{metrics.pending}</strong>
            <span>Disponibles</span>
          </div>
        </article>

        <article>
          <FileText size={22} />
          <div>
            <strong>{formatCurrency(metrics.totalAmount)}</strong>
            <span>Importe total</span>
          </div>
        </article>
      </section>

      {isLoading ? (
        <div className="auction-list-loading">
          <CircleAlert size={26} />
          <span>Consultando facturas emitidas…</span>
        </div>
      ) : invoices.length === 0 ? (
        <section className="social-invoices-empty">
          <ReceiptText size={45} />
          <h2>No hay facturas emitidas</h2>
          <p>Aún no se han registrado comprobantes oficiales para esta área.</p>
        </section>
      ) : (
        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Factura</th>
                  <th>Comprador</th>
                  <th>Compra</th>
                  <th>Importe</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <strong>{invoice.invoiceNumber ?? invoice.id}</strong>
                      <span>{invoice.documentType ?? 'Factura'}</span>
                    </td>
                    <td>
                      <strong>{invoice.buyerDisplayName}</strong>
                      <span>{invoice.buyerEmail}</span>
                    </td>
                    <td>
                      <strong>{invoice.purchaseId}</strong>
                      <span>{invoice.assetId}</span>
                    </td>
                    <td>
                      <strong>{formatCurrency(invoice.amount)}</strong>
                    </td>
                    <td>
                      <strong>{formatDate(invoice.issuedAt ?? invoice.registeredAt ?? invoice.createdAt)}</strong>
                    </td>
                    <td>
                      <span className={invoice.status === 'AVAILABLE' ? 'status-chip success' : 'status-chip info'}>
                        {invoice.status === 'AVAILABLE' ? 'Disponible' : 'Emitida'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SocialServicesShell>
  )
}

export function SocialServicesNotificationsPage() {
  const { session } = useAuth()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadNotifications = async () => {
      setIsLoading(true)
      setError('')

      try {
        const notificationsQuery = query(
          collection(db, 'notifications'),
          where('recipientType', '==', 'SOCIAL_SERVICES'),
        )

        const snapshot = await getDocs(notificationsQuery)
        const nextNotifications = snapshot.docs
          .map((documentSnapshot) => ({
            id: documentSnapshot.id,
            ...documentSnapshot.data(),
          })) as AppNotification[]

        nextNotifications.sort(
          (firstItem, secondItem) =>
            new Date(secondItem.createdAt).getTime() - new Date(firstItem.createdAt).getTime(),
        )

        setNotifications(nextNotifications)
      } catch (requestError) {
        console.error('No se pudieron consultar las notificaciones de Servicios Sociales:', requestError)
        setError('No se pudieron consultar las notificaciones del área.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadNotifications()
  }, [])

  const visibleNotifications = useMemo(() => {
    const normalizedEmail = session?.email?.trim().toLowerCase()

    if (!normalizedEmail) {
      return notifications
    }

    return notifications.filter((notification) => {
      const recipientEmail = (notification.recipientEmail ?? '').trim().toLowerCase()

      return recipientEmail === normalizedEmail || !recipientEmail
    })
  }, [notifications, session?.email])

  return (
    <SocialServicesShell
      title="Notificaciones"
      subtitle="Monitorea avisos operativos, pagos pendientes y cambios que requieren atención del área."
      description="Centro de avisos de Servicios Sociales y seguimiento documental."
    >
      {error && (
        <div className="inventory-message" role="alert">
          <CircleAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="auction-list-loading">
          <CircleAlert size={26} />
          <span>Consultando notificaciones…</span>
        </div>
      ) : visibleNotifications.length === 0 ? (
        <section className="social-invoices-empty">
          <Bell size={45} />
          <h2>No hay notificaciones</h2>
          <p>No se registraron avisos para Servicios Sociales en este momento.</p>
        </section>
      ) : (
        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Asunto</th>
                  <th>Mensaje</th>
                  <th>Entidad</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {visibleNotifications.map((notification) => (
                  <tr key={notification.id}>
                    <td>
                      <strong>{notification.title}</strong>
                      <span>{notification.eventType}</span>
                    </td>
                    <td>
                      <span>{notification.message}</span>
                    </td>
                    <td>
                      <strong>{notification.relatedEntityType}</strong>
                      <span>{notification.relatedEntityId}</span>
                    </td>
                    <td>
                      <strong>{formatDate(notification.createdAt)}</strong>
                    </td>
                    <td>
                      <span className={notification.isRead ? 'status-chip success' : 'status-chip warning'}>
                        {notification.isRead ? 'Leída' : 'Pendiente'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SocialServicesShell>
  )
}

export function SocialServicesAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadAuditLogs = async () => {
      setIsLoading(true)
      setError('')

      try {
        const logsQuery = query(
          collection(db, 'auditLogs'),
          where('actorRole', '==', 'SOCIAL_SERVICES'),
        )

        const snapshot = await getDocs(logsQuery)
        const nextLogs = snapshot.docs
          .map((documentSnapshot) => ({
            id: documentSnapshot.id,
            ...documentSnapshot.data(),
          })) as AuditLog[]

        setLogs(
          nextLogs.sort(
            (firstItem, secondItem) =>
              new Date(secondItem.createdAt).getTime() - new Date(firstItem.createdAt).getTime(),
          ),
        )
      } catch (requestError) {
        console.error('No se pudo consultar la auditoría de Servicios Sociales:', requestError)
        setError('No se pudo consultar la auditoría desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadAuditLogs()
  }, [])

  return (
    <SocialServicesShell
      title="Auditoría"
      subtitle="Consulta el historial de acciones del área y la trazabilidad de facturas, pagos y documentos."
      description="Registro de cambios y actividades relevantes del portal de Servicios Sociales."
    >
      {error && (
        <div className="inventory-message" role="alert">
          <CircleAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="auction-list-loading">
          <CircleAlert size={26} />
          <span>Consultando auditoría…</span>
        </div>
      ) : logs.length === 0 ? (
        <section className="social-invoices-empty">
          <ShieldCheck size={45} />
          <h2>No hay auditoría registrada</h2>
          <p>Aún no se registran movimientos para Servicios Sociales.</p>
        </section>
      ) : (
        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Actor</th>
                  <th>Descripción</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <strong>{log.action}</strong>
                      <span>{log.entityType}</span>
                    </td>
                    <td>
                      <strong>{log.entityId}</strong>
                      <span>{log.purchaseId ?? log.invoiceId ?? log.paymentId ?? log.deliveryId ?? 'Sin referencia'}</span>
                    </td>
                    <td>
                      <strong>{log.actorDisplayName}</strong>
                      <span>{log.actorRole}</span>
                    </td>
                    <td>
                      <span>{log.description}</span>
                    </td>
                    <td>
                      <strong>{formatDate(log.createdAt)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SocialServicesShell>
  )
}
