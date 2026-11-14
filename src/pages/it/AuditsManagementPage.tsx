import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Filter,
  Menu,
  ShieldCheck,
  ShieldAlert,
  Users,
} from 'lucide-react'
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore'
import {
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import { db } from '../../config/firebase'
import { useAuth } from '../../store/AuthContext'
import type {
  AuditAction,
  AuditLog,
} from '../../types/audit'

const actionLabels: Record<AuditAction, string> = {
  AUCTION_CREATED: 'Subasta creada',
  AUCTION_PUBLISHED: 'Subasta publicada',
  BID_ACCEPTED: 'Oferta aceptada',
  BID_REJECTED: 'Oferta rechazada',
  AUCTION_AWARDED: 'Subasta adjudicada',
  AUCTION_DESERTED: 'Subasta desierta',
  AUCTION_CANCELLED: 'Subasta cancelada',
  PURCHASE_CREATED: 'Compra creada',
  PAYMENT_REPORTED: 'Pago reportado',
  PAYMENT_VALIDATED: 'Pago validado',
  PAYMENT_OBSERVED: 'Pago observado',
  PAYMENT_REJECTED: 'Pago rechazado',
  INVOICE_REQUESTED: 'Factura solicitada',
  INVOICE_REGISTERED: 'Factura registrada',
  INVOICE_AVAILABLE: 'Factura disponible',
  DELIVERY_SCHEDULED: 'Entrega programada',
  DELIVERY_RECIPIENT_CONFIRMED: 'Entrega confirmada',
  DELIVERY_COMPLETED: 'Entrega completada',
  PURCHASE_COMPLETED: 'Compra finalizada',
  NOTIFICATION_CREATED: 'Notificación creada',
  EMAIL_QUEUED: 'Correo en cola',
  EMAIL_SENT: 'Correo enviado',
  EMAIL_FAILED: 'Correo fallido',
}

const entityLabels: Record<
  AuditLog['entityType'],
  string
> = {
  AUCTION: 'Subasta',
  BID: 'Oferta',
  ASSET: 'Activo',
  PURCHASE: 'Compra',
  PAYMENT: 'Pago',
  INVOICE: 'Factura',
  DELIVERY: 'Entrega',
  NOTIFICATION: 'Notificación',
  EMAIL: 'Correo',
}

const demoAuditLogs: AuditLog[] = [
  {
    id: 'AUD-DEMO-1',
    action: 'AUCTION_PUBLISHED',
    entityType: 'AUCTION',
    entityId: 'SUB-2048',
    auctionId: 'SUB-2048',
    actorUserId: 'user-it-01',
    actorDisplayName: 'María López',
    actorRole: 'IT',
    description: 'Se publicó la subasta del activo TEC-9001 con fecha de cierre programada.',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'AUD-DEMO-2',
    action: 'PAYMENT_REPORTED',
    entityType: 'PAYMENT',
    entityId: 'PAY-4401',
    paymentId: 'PAY-4401',
    auctionId: 'SUB-2048',
    actorUserId: 'user-accounting-01',
    actorDisplayName: 'Luis Fernández',
    actorRole: 'ACCOUNTING',
    description: 'Se reportó el comprobante de pago para la adjudicación del activo TEC-9001.',
    createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'AUD-DEMO-3',
    action: 'PAYMENT_VALIDATED',
    entityType: 'PAYMENT',
    entityId: 'PAY-4401',
    paymentId: 'PAY-4401',
    actorUserId: 'user-it-02',
    actorDisplayName: 'Carlos Rojas',
    actorRole: 'IT',
    description: 'El pago fue validado y liberado para continuidad del trámite comercial.',
    createdAt: new Date(Date.now() - 9 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'AUD-DEMO-4',
    action: 'DELIVERY_COMPLETED',
    entityType: 'DELIVERY',
    entityId: 'DEL-3304',
    deliveryId: 'DEL-3304',
    purchaseId: 'PUR-1509',
    actorUserId: 'user-social-01',
    actorDisplayName: 'Patricia Vega',
    actorRole: 'SOCIAL_SERVICES',
    description: 'La entrega del activo quedó registrada como completada con firma del receptor.',
    createdAt: new Date(Date.now() - 14 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'AUD-DEMO-5',
    action: 'EMAIL_FAILED',
    entityType: 'EMAIL',
    entityId: 'MAIL-7789',
    actorUserId: 'system',
    actorDisplayName: 'Sistema',
    actorRole: 'SYSTEM',
    description: 'Se registró un fallo en el envío automático de correo de notificación.',
    createdAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'AUD-DEMO-6',
    action: 'AUCTION_CANCELLED',
    entityType: 'AUCTION',
    entityId: 'SUB-1902',
    auctionId: 'SUB-1902',
    actorUserId: 'user-it-01',
    actorDisplayName: 'María López',
    actorRole: 'IT',
    description: 'La subasta fue cancelada por inconsistencias de documentación del activo.',
    createdAt: new Date(Date.now() - 32 * 60 * 60 * 1000).toISOString(),
  },
]

function formatDate(value: string) {
  return new Date(value).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function getActionClass(action: AuditAction) {
  if (
    action === 'PAYMENT_REJECTED' ||
    action === 'PAYMENT_OBSERVED' ||
    action === 'EMAIL_FAILED' ||
    action === 'AUCTION_CANCELLED'
  ) {
    return 'status-chip danger'
  }

  if (
    action === 'PAYMENT_REPORTED' ||
    action === 'AUCTION_CREATED' ||
    action === 'DELIVERY_SCHEDULED' ||
    action === 'NOTIFICATION_CREATED'
  ) {
    return 'status-chip warning'
  }

  return 'status-chip success'
}

export function AuditsManagementPage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 900)
  const [logs, setLogs] = useState<AuditLog[]>(demoAuditLogs)
  const [isLoading, setIsLoading] = useState(true)
  const [isDemoData, setIsDemoData] = useState(true)
  const [error, setError] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('ALL')
  const [roleFilter, setRoleFilter] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    const loadAuditLogs = async () => {
      setIsLoading(true)
      setError('')

      try {
        const snapshot = await getDocs(
          query(
            collection(db, 'auditLogs'),
            orderBy('createdAt', 'desc'),
            limit(80),
          ),
        )

        if (snapshot.empty) {
          setLogs(demoAuditLogs)
          setIsDemoData(true)
          return
        }

        const nextLogs = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        })) as AuditLog[]

        setLogs(nextLogs)
        setIsDemoData(false)
      } catch (requestError) {
        console.error('No se pudo consultar la auditoría:', requestError)
        setLogs(demoAuditLogs)
        setIsDemoData(true)
        setError('No se pudo acceder a Firestore, mostrando registros de referencia del portal.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadAuditLogs()
  }, [])

  const filteredLogs = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()

    return logs.filter((log) => {
      const matchesEntity =
        entityFilter === 'ALL' || log.entityType === entityFilter

      const matchesRole =
        roleFilter === 'ALL' || log.actorRole === roleFilter

      const matchesSearch =
        !search ||
        log.actorDisplayName.toLowerCase().includes(search) ||
        log.entityId.toLowerCase().includes(search) ||
        log.description.toLowerCase().includes(search) ||
        actionLabels[log.action].toLowerCase().includes(search)

      return matchesEntity && matchesRole && matchesSearch
    })
  }, [entityFilter, logs, roleFilter, searchTerm])

  const metrics = useMemo(() => {
    const now = Date.now()

    return {
      total: logs.length,
      last24h: logs.filter(
        (log) => now - new Date(log.createdAt).getTime() <= 24 * 60 * 60 * 1000,
      ).length,
      critical: logs.filter((log) =>
        [
          'PAYMENT_REJECTED',
          'PAYMENT_OBSERVED',
          'EMAIL_FAILED',
          'AUCTION_CANCELLED',
        ].includes(log.action),
      ).length,
      validated: logs.filter((log) =>
        [
          'PAYMENT_VALIDATED',
          'DELIVERY_COMPLETED',
          'PURCHASE_COMPLETED',
          'AUCTION_AWARDED',
        ].includes(log.action),
      ).length,
      users: new Set(logs.map((log) => log.actorDisplayName)).size,
    }
  }, [logs])

  const recentCriticalEvents = useMemo(() => {
    return logs
      .filter((log) =>
        [
          'PAYMENT_REJECTED',
          'PAYMENT_OBSERVED',
          'EMAIL_FAILED',
          'AUCTION_CANCELLED',
        ].includes(log.action),
      )
      .slice(0, 4)
  }, [logs])

  return (
    <div
      className={
        isSidebarOpen
          ? 'inventory-page inventory-sidebar-visible'
          : 'inventory-page'
      }
    >
      <InventorySidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {isSidebarOpen && (
        <button
          className="inventory-sidebar-overlay"
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <header className="inventory-topbar">
        <div className="inventory-topbar-title">
          <button
            className="inventory-menu-button"
            type="button"
            aria-label={
              isSidebarOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'
            }
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen((currentValue) => !currentValue)}
          >
            <Menu size={22} />
          </button>

          <div>
            <button
              className="inventory-back-button"
              type="button"
              onClick={() => navigate('/ti')}
            >
              <ArrowLeft size={18} />
              Dashboard TI
            </button>

            <span>Portal Operativo TI</span>
            <h1>Auditoría y trazabilidad</h1>
          </div>
        </div>

        <div className="inventory-user-actions">
          <div>
            <strong>{session?.displayName}</strong>
            <span>{session?.roleLabel}</span>
          </div>
        </div>
      </header>

      <main className="inventory-content">
        <section className="inventory-introduction">
          <div>
            <span className="inventory-eyebrow">Monitoreo operativo</span>
            <h2>Control interno del flujo de Qroma Exchange</h2>
            <p>
              Revisa la actividad comercial, cambios de estado, pagos, entregas y
              comunicaciones para mantener la operación con trazabilidad completa.
            </p>
          </div>

          <div className="inventory-actions">
            <button
              className="secondary-action-button"
              type="button"
              onClick={() => setSearchTerm('')}
            >
              <Filter size={18} />
              Limpiar filtros
            </button>
          </div>
        </section>

        {isLoading && (
          <div className="inventory-message" role="status">
            <ShieldAlert size={18} />
            <span>Consultando registros de auditoría en Firestore…</span>
          </div>
        )}

        {error && (
          <div className="inventory-message" role="alert">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <ClipboardList size={22} />
            <div>
              <strong>{metrics.total}</strong>
              <span>Eventos totales</span>
            </div>
          </article>

          <article>
            <CheckCircle2 size={22} />
            <div>
              <strong>{metrics.last24h}</strong>
              <span>Últimas 24h</span>
            </div>
          </article>

          <article>
            <ShieldAlert size={22} />
            <div>
              <strong>{metrics.critical}</strong>
              <span>Revisión crítica</span>
            </div>
          </article>

          <article>
            <ShieldCheck size={22} />
            <div>
              <strong>{metrics.validated}</strong>
              <span>Validaciones</span>
            </div>
          </article>

          <article>
            <Users size={22} />
            <div>
              <strong>{metrics.users}</strong>
              <span>Usuarios activos</span>
            </div>
          </article>
        </section>

        <section className="audit-layout">
          <div className="audit-panel audit-panel-large">
            <div className="inventory-toolbar">
              <div className="inventory-search">
                <Filter size={18} />
                <input
                  type="search"
                  value={searchTerm}
                  placeholder="Buscar actor, entidad o descripción"
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>

              <select
                value={entityFilter}
                aria-label="Filtrar por entidad"
                onChange={(event) => setEntityFilter(event.target.value)}
              >
                <option value="ALL">Todas las entidades</option>
                <option value="AUCTION">Subastas</option>
                <option value="BID">Ofertas</option>
                <option value="PAYMENT">Pagos</option>
                <option value="DELIVERY">Entregas</option>
                <option value="INVOICE">Facturas</option>
                <option value="EMAIL">Correos</option>
              </select>

              <select
                value={roleFilter}
                aria-label="Filtrar por rol"
                onChange={(event) => setRoleFilter(event.target.value)}
              >
                <option value="ALL">Todos los roles</option>
                <option value="IT">TI</option>
                <option value="ACCOUNTING">Contabilidad</option>
                <option value="SOCIAL_SERVICES">Servicios sociales</option>
                <option value="SYSTEM">Sistema</option>
              </select>
            </div>

            <div className="audit-table-wrapper">
              <table className="inventory-table audit-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Entidad</th>
                    <th>Evento</th>
                    <th>Fecha</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="audit-empty-state">
                        No hay eventos que coincidan con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <strong>{log.actorDisplayName}</strong>
                          <span>{log.actorRole}</span>
                        </td>
                        <td>
                          <strong>{entityLabels[log.entityType]}</strong>
                          <span>{log.entityId}</span>
                        </td>
                        <td>
                          <span className={getActionClass(log.action)}>
                            {actionLabels[log.action]}
                          </span>
                        </td>
                        <td>
                          <strong>{formatDate(log.createdAt)}</strong>
                        </td>
                        <td>
                          <span>{log.description}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="audit-panel audit-panel-side">
            <div className="audit-side-card">
              <div className="audit-side-header">
                <AlertTriangle size={18} />
                <strong>Eventos críticos</strong>
              </div>

              {recentCriticalEvents.length === 0 ? (
                <p className="audit-side-empty">No se detectaron incidencias recientes.</p>
              ) : (
                recentCriticalEvents.map((log) => (
                  <div className="audit-side-item" key={log.id}>
                    <span className={getActionClass(log.action)}>
                      {actionLabels[log.action]}
                    </span>
                    <strong>{log.entityId}</strong>
                    <small>{formatDate(log.createdAt)}</small>
                  </div>
                ))
              )}
            </div>

            <div className="audit-side-card">
              <div className="audit-side-header">
                <ClipboardList size={18} />
                <strong>Controles de auditoría</strong>
              </div>

              <ul className="audit-checklist">
                <li>Seguimiento de subastas, ofertas y adjudicaciones.</li>
                <li>Validación de pagos y comprobantes antes de liberación.</li>
                <li>Registro de entregas con confirmación del receptor.</li>
                <li>Alertas por errores de envío de correos y pagos observados.</li>
              </ul>
            </div>

            <div className="audit-side-card audit-side-card-highlight">
              <div className="audit-side-header">
                <ShieldCheck size={18} />
                <strong>Estado del portal</strong>
              </div>

              <p>
                {isDemoData
                  ? 'Se está visualizando un conjunto de registros de referencia para validar el flujo de auditoría.'
                  : 'Los eventos mostrados provienen de Firestore y están sincronizados con la operación real.'}
              </p>
            </div>
          </aside>
        </section>
      </main>
    </div>
  )
}
