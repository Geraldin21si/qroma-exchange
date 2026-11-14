import {
  Boxes,
  CheckCircle2,
  CircleAlert,
  FileText,
  LayoutDashboard,
  Menu,
  ReceiptText,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react'
import {
  collection,
  getDocs,
  orderBy,
  query,
} from 'firebase/firestore'
import {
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
import { getInventoryAssets } from '../../services/inventoryService'
import { getReportedPayments } from '../../services/paymentService'
import { useAuth } from '../../store/AuthContext'
import type { AuditLog } from '../../types/audit'
import type { InventoryAsset } from '../../types/inventory'
import type { Invoice, Payment } from '../../types/purchase'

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

export function AccountingInventoryPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 900)
  const [assets, setAssets] = useState<InventoryAsset[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const menuItems = [
    { label: 'Dashboard contable', path: '/contabilidad', icon: LayoutDashboard },
    { label: 'Resultados de subastas', path: '/contabilidad/subastas', icon: TrendingUp },
    { label: 'Inventario valorizado', path: '/contabilidad/inventario', icon: Boxes },
    { label: 'Pagos validados', path: '/contabilidad/pagos', icon: CheckCircle2 },
    { label: 'Comprobantes', path: '/contabilidad/comprobantes', icon: FileText },
    { label: 'Auditoría', path: '/contabilidad/auditoria', icon: ShieldCheck },
  ]

  useEffect(() => {
    const fetchAssets = async () => {
      setIsLoading(true)
      setError('')

      try {
        const data = await getInventoryAssets()
        setAssets(data)
      } catch (requestError) {
        console.error('No se pudo consultar el inventario contable:', requestError)
        setError('No se pudo consultar el inventario desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void fetchAssets()
  }, [])

  const filteredAssets = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()

    return assets.filter((asset) => {
      const matchesSearch =
        !search ||
        asset.id.toLowerCase().includes(search) ||
        asset.equipmentName.toLowerCase().includes(search) ||
        asset.brand.toLowerCase().includes(search) ||
        asset.model.toLowerCase().includes(search) ||
        (asset.assetCode ?? '').toLowerCase().includes(search)

      return matchesSearch
    })
  }, [assets, searchTerm])

  const metrics = useMemo(() => ({
    total: assets.length,
    valued: assets.filter((asset) => asset.valuationStatus === 'VALUED').length,
    available: assets.filter((asset) => asset.assetSituation === 'AVAILABLE').length,
    auctionReady: assets.filter((asset) => asset.auctionEligibility === 'ELIGIBLE').length,
  }), [assets])

  return (
    <div className={isSidebarOpen ? 'accounting-auctions-shell sidebar-visible' : 'accounting-auctions-shell'}>
      <aside className={isSidebarOpen ? 'accounting-auctions-sidebar open' : 'accounting-auctions-sidebar'} aria-label="Menú de contabilidad">
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">QX</div>
            <div>
              <strong>Qroma Exchange</strong>
              <span>Portal de Contabilidad</span>
            </div>
          </div>
          <button className="inventory-sidebar-close" type="button" aria-label="Cerrar menú lateral" onClick={() => setIsSidebarOpen(false)}>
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
        <button className="inventory-sidebar-overlay" type="button" aria-label="Cerrar menú lateral" onClick={() => setIsSidebarOpen(false)} />
      )}

      <main className="accounting-auctions-page">
        <header className="accounting-auctions-header">
          <div className="create-auction-title-row">
            <button className="inventory-menu-button" type="button" aria-label={isSidebarOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'} aria-expanded={isSidebarOpen} onClick={() => setIsSidebarOpen((current) => !current)}>
              <Menu size={22} />
            </button>

            <div>
              <span>Portal de Contabilidad</span>
              <h1>Inventario valorizado</h1>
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
          <div className="accounting-readonly-banner" style={{ borderRadius: '22px', padding: '1.8rem 2rem', marginBottom: '1.5rem' }}>
            <span className="inventory-eyebrow">VISIBILIDAD DE CONTABILIDAD</span>
            <h2 style={{ margin: '0.8rem 0 0.4rem', fontSize: '2.2rem' }}>Inventario con sustento contable</h2>
            <p style={{ margin: 0, maxWidth: '1100px', fontSize: '1.2rem', lineHeight: 1.5 }}>
              Consulta la valorización, situación operativa y elegibilidad financiera de cada activo para seguimiento y control.
            </p>
          </div>
        </section>

        {isLoading && (
          <div className="inventory-message" role="status">
            <CircleAlert size={18} />
            <span>Consultando activos desde Firestore…</span>
          </div>
        )}

        {error && (
          <div className="inventory-message" role="alert">
            <ShieldCheck size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <Boxes size={22} />
            <div>
              <strong>{metrics.total}</strong>
              <span>Total activos</span>
            </div>
          </article>
          <article>
            <CheckCircle2 size={22} />
            <div>
              <strong>{metrics.valued}</strong>
              <span>Valorizados</span>
            </div>
          </article>
          <article>
            <Boxes size={22} />
            <div>
              <strong>{metrics.available}</strong>
              <span>Disponibles</span>
            </div>
          </article>
          <article>
            <ShieldCheck size={22} />
            <div>
              <strong>{metrics.auctionReady}</strong>
              <span>Aptos para subasta</span>
            </div>
          </article>
        </section>

        <section className="inventory-panel">
          <div className="inventory-toolbar">
            <div className="inventory-search">
              <Search size={18} />
              <input type="search" value={searchTerm} placeholder="Buscar activo, código o marca" onChange={(event) => setSearchTerm(event.target.value)} />
            </div>
          </div>

          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Marca/modelo</th>
                  <th>Situación</th>
                  <th>Valorización</th>
                  <th>Estado operativo</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="audit-empty-state">No hay activos que coincidan con la búsqueda.</td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => (
                    <tr key={asset.id}>
                      <td>
                        <strong>{asset.equipmentName}</strong>
                        <span>{asset.id}</span>
                      </td>
                      <td>
                        <strong>{asset.brand}</strong>
                        <span>{asset.model}</span>
                      </td>
                      <td>
                        <span className="status-chip warning">{asset.assetSituation}</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(asset.marketValuation ?? asset.tradeInValuation ?? asset.qromaProposedValue)}</strong>
                        <span>{asset.valuationStatus}</span>
                      </td>
                      <td>
                        <strong>{asset.operationalStatus}</strong>
                        <span>{asset.physicalCondition}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}

export function AccountingPaymentsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const [payments, setPayments] = useState<Payment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const menuItems = [
    { label: 'Dashboard contable', path: '/contabilidad', icon: LayoutDashboard },
    { label: 'Resultados de subastas', path: '/contabilidad/subastas', icon: TrendingUp },
    { label: 'Inventario valorizado', path: '/contabilidad/inventario', icon: Boxes },
    { label: 'Pagos validados', path: '/contabilidad/pagos', icon: CheckCircle2 },
    { label: 'Comprobantes', path: '/contabilidad/comprobantes', icon: FileText },
    { label: 'Auditoría', path: '/contabilidad/auditoria', icon: ShieldCheck },
  ]

  useEffect(() => {
    const fetchPayments = async () => {
      setIsLoading(true)
      setError('')

      try {
        const data = await getReportedPayments()
        setPayments(data)
      } catch (requestError) {
        console.error('No se pudieron consultar los pagos:', requestError)
        setError('No se pudieron consultar los pagos desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void fetchPayments()
  }, [])

  const total = useMemo(() => payments.reduce((sum, payment) => sum + payment.reportedAmount, 0), [payments])

  return (
    <div className={location.pathname === '/contabilidad/pagos' ? 'accounting-auctions-shell sidebar-visible' : 'accounting-auctions-shell'}>
      <aside className="accounting-auctions-sidebar open" aria-label="Menú de contabilidad">
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">QX</div>
            <div>
              <strong>Qroma Exchange</strong>
              <span>Portal de Contabilidad</span>
            </div>
          </div>
          <button className="inventory-sidebar-close" type="button" aria-label="Cerrar menú lateral" onClick={() => navigate('/contabilidad')}>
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
                  navigate(item.path)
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

      <main className="accounting-auctions-page" style={{ minHeight: '100vh' }}>
        <header className="accounting-auctions-header">
          <div className="create-auction-title-row">
            <button className="inventory-menu-button" type="button" aria-label="Mostrar menú lateral" onClick={() => navigate('/contabilidad')}>
              <Menu size={22} />
            </button>

            <div>
              <span>CONSULTA</span>
              <h1>Pagos validados</h1>
            </div>
          </div>

          <div className="accounting-user-actions">
            <div>
              <strong>{session?.displayName}</strong>
              <span>{session?.roleLabel}</span>
            </div>
          </div>
        </header>

        <section className="inventory-introduction">
          <div className="accounting-readonly-banner" style={{ borderRadius: '22px', padding: '1.8rem 2rem', marginBottom: '1.5rem' }}>
            <span className="inventory-eyebrow">CONTROL FINANCIERO</span>
            <h2 style={{ margin: '0.8rem 0 0.4rem', fontSize: '2.3rem' }}>Pagos reportados y revisados</h2>
            <p style={{ margin: 0, maxWidth: '1100px', fontSize: '1.2rem', lineHeight: 1.5 }}>
              Consulta el cumplimiento de pagos registrados por el área operativa y la información asociada a la compra.
            </p>
          </div>
        </section>

        {isLoading && (
          <div className="inventory-message" role="status">
            <CircleAlert size={18} />
            <span>Consultando pagos en Firestore…</span>
          </div>
        )}

        {error && (
          <div className="inventory-message" role="alert">
            <ShieldCheck size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <ReceiptText size={22} />
            <div>
              <strong>{payments.length}</strong>
              <span>Pagos reportados</span>
            </div>
          </article>
          <article>
            <CheckCircle2 size={22} />
            <div>
              <strong>{formatCurrency(total)}</strong>
              <span>Importe total</span>
            </div>
          </article>
        </section>

        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Compra</th>
                  <th>Pagador</th>
                  <th>Importe</th>
                  <th>Entidad</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="audit-empty-state">No hay pagos reportados para consultar.</td>
                  </tr>
                ) : (
                  payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <strong>{payment.purchaseId}</strong>
                        <span>{payment.auctionId}</span>
                      </td>
                      <td>
                        <strong>{payment.payerDisplayName}</strong>
                        <span>{payment.payerEmail}</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(payment.reportedAmount)}</strong>
                        <span>{payment.currency}</span>
                      </td>
                      <td>
                        <strong>{payment.financialEntity || 'No indicada'}</strong>
                        <span>{payment.operationNumber}</span>
                      </td>
                      <td>
                        <span className="status-chip warning">{payment.status}</span>
                      </td>
                      <td>
                        <strong>{formatDate(payment.reportedAt)}</strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}

export function AccountingInvoicesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const menuItems = [
    { label: 'Dashboard contable', path: '/contabilidad', icon: LayoutDashboard },
    { label: 'Resultados de subastas', path: '/contabilidad/subastas', icon: TrendingUp },
    { label: 'Inventario valorizado', path: '/contabilidad/inventario', icon: Boxes },
    { label: 'Pagos validados', path: '/contabilidad/pagos', icon: CheckCircle2 },
    { label: 'Comprobantes', path: '/contabilidad/comprobantes', icon: FileText },
    { label: 'Auditoría', path: '/contabilidad/auditoria', icon: ShieldCheck },
  ]

  useEffect(() => {
    const fetchInvoices = async () => {
      setIsLoading(true)
      setError('')

      try {
        const data = await getInvoices()
        setInvoices(data)
      } catch (requestError) {
        console.error('No se pudieron consultar los comprobantes:', requestError)
        setError('No se pudieron consultar los comprobantes desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void fetchInvoices()
  }, [])

  const total = useMemo(() => invoices.reduce((sum, invoice) => sum + invoice.amount, 0), [invoices])

  return (
    <div className="accounting-auctions-shell sidebar-visible">
      <aside className="accounting-auctions-sidebar open" aria-label="Menú de contabilidad">
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">QX</div>
            <div>
              <strong>Qroma Exchange</strong>
              <span>Portal de Contabilidad</span>
            </div>
          </div>
          <button className="inventory-sidebar-close" type="button" aria-label="Cerrar menú lateral" onClick={() => navigate('/contabilidad')}>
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
                  navigate(item.path)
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

      <main className="accounting-auctions-page" style={{ minHeight: '100vh' }}>
        <header className="accounting-auctions-header">
          <div className="create-auction-title-row">
            <button className="inventory-menu-button" type="button" aria-label="Mostrar menú lateral" onClick={() => navigate('/contabilidad')}>
              <Menu size={22} />
            </button>

            <div>
              <span>CONSULTA</span>
              <h1>Comprobantes</h1>
            </div>
          </div>

          <div className="accounting-user-actions">
            <div>
              <strong>{session?.displayName}</strong>
              <span>{session?.roleLabel}</span>
            </div>
          </div>
        </header>

        <section className="inventory-introduction">
          <div className="accounting-readonly-banner" style={{ borderRadius: '22px', padding: '1.8rem 2rem', marginBottom: '1.5rem' }}>
            <span className="inventory-eyebrow">DOCUMENTACIÓN</span>
            <h2 style={{ margin: '0.8rem 0 0.4rem', fontSize: '2.3rem' }}>Facturas y comprobantes</h2>
            <p style={{ margin: 0, maxWidth: '1100px', fontSize: '1.2rem', lineHeight: 1.5 }}>
              Consulta únicamente la documentación disponible para soporte contable, sin posibilidad de edición o carga de cambios.
            </p>
          </div>
        </section>

        {isLoading && (
          <div className="inventory-message" role="status">
            <CircleAlert size={18} />
            <span>Consultando comprobantes desde Firestore…</span>
          </div>
        )}

        {error && (
          <div className="inventory-message" role="alert">
            <ShieldCheck size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <FileText size={22} />
            <div>
              <strong>{invoices.length}</strong>
              <span>Comprobantes</span>
            </div>
          </article>
          <article>
            <CheckCircle2 size={22} />
            <div>
              <strong>{formatCurrency(total)}</strong>
              <span>Importe total</span>
            </div>
          </article>
        </section>

        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Compra</th>
                  <th>Solicitante</th>
                  <th>Documento</th>
                  <th>Importe</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="audit-empty-state">No hay comprobantes para mostrar.</td>
                  </tr>
                ) : (
                  invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>
                        <strong>{invoice.purchaseId}</strong>
                        <span>{invoice.auctionId}</span>
                      </td>
                      <td>
                        <strong>{invoice.buyerDisplayName}</strong>
                        <span>{invoice.buyerEmail}</span>
                      </td>
                      <td>
                        <strong>{invoice.documentType || 'Comprobante'}</strong>
                        <span>{invoice.invoiceNumber || invoice.id}</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(invoice.amount)}</strong>
                        <span>{invoice.currency}</span>
                      </td>
                      <td>
                        <span className="status-chip success">{invoice.status}</span>
                      </td>
                      <td>
                        <strong>{formatDate(invoice.registeredAt ?? invoice.issuedAt ?? invoice.updatedAt)}</strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}

export function AccountingAuditPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const menuItems = [
    { label: 'Dashboard contable', path: '/contabilidad', icon: LayoutDashboard },
    { label: 'Resultados de subastas', path: '/contabilidad/subastas', icon: TrendingUp },
    { label: 'Inventario valorizado', path: '/contabilidad/inventario', icon: Boxes },
    { label: 'Pagos validados', path: '/contabilidad/pagos', icon: CheckCircle2 },
    { label: 'Comprobantes', path: '/contabilidad/comprobantes', icon: FileText },
    { label: 'Auditoría', path: '/contabilidad/auditoria', icon: ShieldCheck },
  ]

  useEffect(() => {
    const fetchLogs = async () => {
      setIsLoading(true)
      setError('')

      try {
        const snapshot = await getDocs(
          query(
            collection(db, 'auditLogs'),
            orderBy('createdAt', 'desc'),
          ),
        )

        setLogs(
          snapshot.docs.map((document) => ({
            id: document.id,
            ...document.data(),
          })) as AuditLog[],
        )
      } catch (requestError) {
        console.error('No se pudo consultar la auditoría contable:', requestError)
        setError('No se pudo consultar la auditoría desde Firestore.')
      } finally {
        setIsLoading(false)
      }
    }

    void fetchLogs()
  }, [])

  const filteredLogs = useMemo(() => {
    return logs.filter((log) =>
      ['ACCOUNTING', 'IT', 'SOCIAL_SERVICES', 'SYSTEM'].includes(log.actorRole) ||
      log.entityType === 'PAYMENT' ||
      log.entityType === 'INVOICE' ||
      log.entityType === 'AUCTION',
    )
  }, [logs])

  return (
    <div className="accounting-auctions-shell sidebar-visible">
      <aside className="accounting-auctions-sidebar open" aria-label="Menú de contabilidad">
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">QX</div>
            <div>
              <strong>Qroma Exchange</strong>
              <span>Portal de Contabilidad</span>
            </div>
          </div>
          <button className="inventory-sidebar-close" type="button" aria-label="Cerrar menú lateral" onClick={() => navigate('/contabilidad')}>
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
                  navigate(item.path)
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

      <main className="accounting-auctions-page" style={{ minHeight: '100vh' }}>
        <header className="accounting-auctions-header">
          <div className="create-auction-title-row">
            <button className="inventory-menu-button" type="button" aria-label="Mostrar menú lateral" onClick={() => navigate('/contabilidad')}>
              <Menu size={22} />
            </button>

            <div>
              <span>CONSULTA</span>
              <h1>Auditoría contable</h1>
            </div>
          </div>

          <div className="accounting-user-actions">
            <div>
              <strong>{session?.displayName}</strong>
              <span>{session?.roleLabel}</span>
            </div>
          </div>
        </header>

        <section className="inventory-introduction">
          <div className="accounting-readonly-banner" style={{ borderRadius: '22px', padding: '1.8rem 2rem', marginBottom: '1.5rem' }}>
            <span className="inventory-eyebrow">TRAZABILIDAD</span>
            <h2 style={{ margin: '0.8rem 0 0.4rem', fontSize: '2.3rem' }}>Historial financiero y operativo</h2>
            <p style={{ margin: 0, maxWidth: '1100px', fontSize: '1.2rem', lineHeight: 1.5 }}>
              Consulta los eventos relevantes para el control contable y la revisión documental del portal.
            </p>
          </div>
        </section>

        {isLoading && (
          <div className="inventory-message" role="status">
            <CircleAlert size={18} />
            <span>Consultando registros de auditoría…</span>
          </div>
        )}

        {error && (
          <div className="inventory-message" role="alert">
            <ShieldCheck size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="inventory-panel">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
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
                    <td colSpan={5} className="audit-empty-state">No hay auditoría registrada para esta consulta.</td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <strong>{log.actorDisplayName}</strong>
                        <span>{log.actorRole}</span>
                      </td>
                      <td>
                        <strong>{log.entityType}</strong>
                        <span>{log.entityId}</span>
                      </td>
                      <td>
                        <span className="status-chip warning">{log.action}</span>
                      </td>
                      <td>
                        <strong>{new Date(log.createdAt).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })}</strong>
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
        </section>
      </main>
    </div>
  )
}
