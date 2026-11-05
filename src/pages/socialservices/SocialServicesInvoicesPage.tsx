import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import {
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  getRequestedInvoices,
  registerInvoice,
} from '../../services/invoiceService'
import { getPurchases } from '../../services/purchaseService'
import { useAuth } from '../../store/AuthContext'
import type {
  Invoice,
  Purchase,
} from '../../types/purchase'

interface SocialServicesMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const socialServicesMenuItems:
  SocialServicesMenuItem[] = [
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
  ]

function toDateInput(date: Date) {
  const offset = date.getTimezoneOffset()

  const localDate = new Date(
    date.getTime() - offset * 60_000,
  )

  return localDate.toISOString().slice(0, 10)
}

function formatCurrency(value: number) {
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

  return new Date(value).toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

export function SocialServicesInvoicesPage() {
  const navigate = useNavigate()
  const location = useLocation()
 const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [invoices, setInvoices] = useState<
    Invoice[]
  >([])

  const [purchases, setPurchases] = useState<
    Purchase[]
  >([])

  const [selectedInvoice, setSelectedInvoice] =
    useState<Invoice | null>(null)

  const [invoiceNumber, setInvoiceNumber] =
    useState('')

  const [issueDate, setIssueDate] = useState(
    () => toDateInput(new Date()),
  )

  const [
    sharePointFileName,
    setSharePointFileName,
  ] = useState('')

  const [
    sharePointDocumentId,
    setSharePointDocumentId,
  ] = useState('')

  const [
    sharePointWebUrl,
    setSharePointWebUrl,
  ] = useState('')

  const [observation, setObservation] =
    useState('')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isRegistering, setIsRegistering] =
    useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadInvoices = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const [
        requestedInvoices,
        storedPurchases,
      ] = await Promise.all([
        getRequestedInvoices(),
        getPurchases(),
      ])

      setInvoices(requestedInvoices)
      setPurchases(storedPurchases)

      setSelectedInvoice(
        (currentInvoice) => {
          if (!currentInvoice) {
            return null
          }

          return (
            requestedInvoices.find(
              (invoice) =>
                invoice.id ===
                currentInvoice.id,
            ) ?? null
          )
        },
      )
    } catch (requestError) {
      console.error(
        'No se pudieron cargar las facturas:',
        requestError,
      )

      setError(
        'No se pudieron consultar las facturas solicitadas.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadInvoices()
  }, [loadInvoices])

  const purchaseById = useMemo(() => {
    return new Map(
      purchases.map((purchase) => [
        purchase.id,
        purchase,
      ]),
    )
  }, [purchases])

  const selectedPurchase = selectedInvoice
    ? purchaseById.get(
        selectedInvoice.purchaseId,
      ) ?? null
    : null

  const metrics = useMemo(() => {
    const totalAmount = invoices.reduce(
      (total, invoice) =>
        total + invoice.amount,
      0,
    )

    const requestedToday = invoices.filter(
      (invoice) => {
        const requestedAt =
          invoice.requestedAt ??
          invoice.createdAt

        return (
          new Date(
            requestedAt,
          ).toDateString() ===
          new Date().toDateString()
        )
      },
    ).length

    return {
      requested: invoices.length,
      requestedToday,
      totalAmount,
      withValidatedPayment:
        invoices.filter(
          (invoice) =>
            Boolean(invoice.paymentId),
        ).length,
    }
  }, [invoices])

  const openInvoiceForm = (
    invoice: Invoice,
  ) => {
    setSelectedInvoice(invoice)
    setInvoiceNumber('')
    setIssueDate(toDateInput(new Date()))
    setSharePointFileName('')
    setSharePointDocumentId('')
    setSharePointWebUrl('')
    setObservation('')
    setError('')
    setMessage('')
  }

  const closeInvoiceForm = () => {
    if (isRegistering) {
      return
    }

    setSelectedInvoice(null)
    setInvoiceNumber('')
    setSharePointFileName('')
    setSharePointDocumentId('')
    setSharePointWebUrl('')
    setObservation('')
    setError('')
  }

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile =
      event.target.files?.[0]

    if (!selectedFile) {
      setSharePointFileName('')
      return
    }

    const normalizedFileName =
      selectedFile.name.toLowerCase()

    if (
      !normalizedFileName.endsWith('.pdf')
    ) {
      event.target.value = ''
      setSharePointFileName('')

      setError(
        'La factura debe ser un archivo PDF.',
      )

      return
    }

    const maximumSize =
      10 * 1024 * 1024

    if (selectedFile.size > maximumSize) {
      event.target.value = ''
      setSharePointFileName('')

      setError(
        'La factura no debe superar los 10 MB.',
      )

      return
    }

    setSharePointFileName(
      selectedFile.name,
    )

    setError('')
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')

    if (!selectedInvoice || !session) {
      setError(
        'La sesión o la factura seleccionada ya no está disponible.',
      )

      return
    }

    if (!invoiceNumber.trim()) {
      setError(
        'El número de factura es obligatorio.',
      )

      return
    }

    if (!issueDate) {
      setError(
        'La fecha de emisión es obligatoria.',
      )

      return
    }

    const issueDateValue =
      new Date(`${issueDate}T12:00:00`)

    if (
      Number.isNaN(
        issueDateValue.getTime(),
      )
    ) {
      setError(
        'La fecha de emisión no es válida.',
      )

      return
    }

    if (
      issueDateValue.getTime() >
      Date.now()
    ) {
      setError(
        'La fecha de emisión no puede estar en el futuro.',
      )

      return
    }

    if (!sharePointFileName) {
      setError(
        'Selecciona el archivo PDF de la factura.',
      )

      return
    }

    if (sharePointWebUrl.trim()) {
      try {
        const parsedUrl = new URL(
          sharePointWebUrl.trim(),
        )

        if (
          parsedUrl.protocol !== 'https:'
        ) {
          throw new Error()
        }
      } catch {
        setError(
          'La dirección de SharePoint debe ser una URL HTTPS válida.',
        )

        return
      }
    }

    setIsRegistering(true)

    try {
      const result =
        await registerInvoice(
          {
            purchaseId:
              selectedInvoice.purchaseId,
            invoiceNumber:
              invoiceNumber.trim(),
            issueDate:
              issueDateValue.toISOString(),
            sharePointFileName,
            sharePointDocumentId:
              sharePointDocumentId.trim() ||
              undefined,
            sharePointWebUrl:
              sharePointWebUrl.trim() ||
              undefined,
            observation:
              observation.trim() ||
              undefined,
          },
          session,
        )

      setSelectedInvoice(null)

      setMessage(
        `Factura ${result.invoice.invoiceNumber} registrada correctamente. Se notificó al colaborador y a Contabilidad.`,
      )

      await loadInvoices()
    } catch (requestError) {
      console.error(
        'No se pudo registrar la factura:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la factura.',
      )
    } finally {
      setIsRegistering(false)
    }
  }

  return (
    <div
      className={
        isSidebarOpen
          ? 'social-invoices-shell sidebar-visible'
          : 'social-invoices-shell'
      }
    >
      <aside
        className={
          isSidebarOpen
            ? 'social-invoices-sidebar open'
            : 'social-invoices-sidebar'
        }
        aria-label="Navegación de Servicios Sociales"
      >
        <div className="inventory-sidebar-heading">
          <div className="sidebar-brand">
            <div className="brand-mark small">
              QX
            </div>

            <div>
              <strong>Qroma Exchange</strong>

              <span>
                Portal de Servicios Sociales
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
          {socialServicesMenuItems.map(
            (item) => {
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

                    if (
                      window.innerWidth <= 900
                    ) {
                      setIsSidebarOpen(false)
                    }
                  }}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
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

      <main className="social-invoices-page">
        <header className="social-invoices-header">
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
                Portal de Servicios Sociales
              </span>

              <h1>
                Facturas solicitadas
              </h1>

              <p>
                Registra las facturas asociadas a
                pagos validados por TI.
              </p>
            </div>
          </div>

          <div className="social-invoices-user">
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

        <div
          className="social-invoices-notice"
          role="status"
        >
          <ShieldCheck size={20} />

          <div>
            <strong>
              Facturas con pago validado
            </strong>

            <span>
              Cada solicitud fue generada después de
              la validación del pago por TI.
            </span>
          </div>
        </div>

        {error && !selectedInvoice && (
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
              onClick={() => setMessage('')}
            >
              ×
            </button>
          </div>
        )}

        <section className="inventory-metrics">
          <article>
            <FileText size={22} />

            <div>
              <strong>
                {metrics.requested}
              </strong>

              <span>
                Facturas solicitadas
              </span>
            </div>
          </article>

          <article>
            <CalendarClock size={22} />

            <div>
              <strong>
                {metrics.requestedToday}
              </strong>

              <span>
                Solicitadas hoy
              </span>
            </div>
          </article>

          <article>
            <CheckCircle2 size={22} />

            <div>
              <strong>
                {
                  metrics.withValidatedPayment
                }
              </strong>

              <span>
                Con pago validado
              </span>
            </div>
          </article>

          <article>
            <ReceiptText size={22} />

            <div>
              <strong>
                {formatCurrency(
                  metrics.totalAmount,
                )}
              </strong>

              <span>
                Importe solicitado
              </span>
            </div>
          </article>
        </section>

        <section className="social-invoices-toolbar">
          <div>
            <strong>
              Solicitudes pendientes
            </strong>

            <span>
              Los archivos deberán almacenarse en
              SharePoint, carpeta 04_Comprobantes.
            </span>
          </div>

          <button
            className="secondary-action-button"
            type="button"
            disabled={isLoading}
            onClick={() => {
              void loadInvoices()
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
              Consultando facturas solicitadas…
            </span>
          </div>
        ) : invoices.length === 0 ? (
          <section className="social-invoices-empty">
            <CheckCircle2 size={45} />

            <h2>
              No hay facturas pendientes
            </h2>

            <p>
              Todas las solicitudes recibidas ya
              fueron procesadas.
            </p>
          </section>
        ) : (
          <section className="inventory-panel">
            <div className="inventory-table-wrapper">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Solicitud</th>
                    <th>Compra y activo</th>
                    <th>Adjudicatario</th>
                    <th>Importe</th>
                    <th>Pago</th>
                    <th>Fecha solicitada</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {invoices.map((invoice) => {
                    const purchase =
                      purchaseById.get(
                        invoice.purchaseId,
                      )

                    return (
                      <tr key={invoice.id}>
                        <td>
                          <strong>
                            {invoice.id}
                          </strong>

                          <span className="status-chip warning">
                            Solicitada
                          </span>
                        </td>

                        <td>
                          <strong>
                            {purchase?.assetName ??
                              invoice.assetId}
                          </strong>

                          <span>
                            {invoice.purchaseId}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              invoice.buyerDisplayName
                            }
                          </strong>

                          <span>
                            {invoice.buyerEmail}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {formatCurrency(
                              invoice.amount,
                            )}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {invoice.paymentId}
                          </strong>

                          <span>
                            Validado por TI
                          </span>
                        </td>

                        <td>
                          <strong>
                            {formatDate(
                              invoice.requestedAt,
                            )}
                          </strong>
                        </td>

                        <td>
                          <button
                            className="social-register-invoice-button"
                            type="button"
                            onClick={() =>
                              openInvoiceForm(
                                invoice,
                              )
                            }
                          >
                            <ReceiptText size={17} />
                            Emitir factura
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {selectedInvoice && (
        <div className="asset-modal-backdrop">
          <section
            className="social-invoice-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-modal-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  Registrar factura
                </span>

                <h2 id="invoice-modal-title">
                  {selectedPurchase?.assetName ??
                    selectedInvoice.purchaseId}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar formulario"
                disabled={isRegistering}
                onClick={closeInvoiceForm}
              >
                <X size={21} />
              </button>
            </div>

            <div className="social-invoice-summary">
              <div>
                <span>Compra</span>

                <strong>
                  {selectedInvoice.purchaseId}
                </strong>
              </div>

              <div>
                <span>Adjudicatario</span>

                <strong>
                  {
                    selectedInvoice.buyerDisplayName
                  }
                </strong>
              </div>

              <div>
                <span>Importe</span>

                <strong>
                  {formatCurrency(
                    selectedInvoice.amount,
                  )}
                </strong>
              </div>

              <div>
                <span>Pago validado</span>

                <strong>
                  {selectedInvoice.paymentId}
                </strong>
              </div>
            </div>

            <form
              className="social-invoice-form"
              onSubmit={handleSubmit}
            >
              <div className="social-invoice-form-grid">
                <div>
                  <label htmlFor="invoice-number">
                    Número de factura
                  </label>

                  <input
                    id="invoice-number"
                    type="text"
                    maxLength={80}
                    value={invoiceNumber}
                    disabled={isRegistering}
                    placeholder="Ejemplo: F001-00001234"
                    onChange={(event) => {
                      setInvoiceNumber(
                        event.target.value,
                      )

                      setError('')
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="invoice-issue-date">
                    Fecha de emisión
                  </label>

                  <input
                    id="invoice-issue-date"
                    type="date"
                    value={issueDate}
                    max={toDateInput(new Date())}
                    disabled={isRegistering}
                    onChange={(event) => {
                      setIssueDate(
                        event.target.value,
                      )

                      setError('')
                    }}
                  />
                </div>
              </div>

              <label htmlFor="invoice-file">
                Archivo de la factura
              </label>

              <label
                className="invoice-file-selector"
                htmlFor="invoice-file"
              >
                <Upload size={22} />

                <div>
                  <strong>
                    {sharePointFileName ||
                      'Seleccionar factura PDF'}
                  </strong>

                  <span>
                    Archivo PDF, máximo 10 MB
                  </span>
                </div>
              </label>

              <input
                id="invoice-file"
                className="payment-evidence-input"
                type="file"
                accept=".pdf,application/pdf"
                disabled={isRegistering}
                onChange={handleFileChange}
              />

              <small className="auction-field-help">
                Durante DEV se registra el nombre del
                archivo. La carga automática se
                conectará posteriormente con
                SharePoint.
              </small>

              <div className="social-invoice-form-grid">
                <div>
                  <label htmlFor="sharepoint-document-id">
                    ID documental de SharePoint
                  </label>

                  <input
                    id="sharepoint-document-id"
                    type="text"
                    maxLength={250}
                    value={sharePointDocumentId}
                    disabled={isRegistering}
                    placeholder="Opcional durante DEV"
                    onChange={(event) =>
                      setSharePointDocumentId(
                        event.target.value,
                      )
                    }
                  />
                </div>

                <div>
                  <label htmlFor="sharepoint-web-url">
                    URL de SharePoint
                  </label>

                  <input
                    id="sharepoint-web-url"
                    type="url"
                    maxLength={1000}
                    value={sharePointWebUrl}
                    disabled={isRegistering}
                    placeholder="https://..."
                    onChange={(event) => {
                      setSharePointWebUrl(
                        event.target.value,
                      )

                      setError('')
                    }}
                  />
                </div>
              </div>

              <label htmlFor="invoice-observation">
                Observaciones
              </label>

              <textarea
                id="invoice-observation"
                rows={3}
                maxLength={500}
                value={observation}
                disabled={isRegistering}
                placeholder="Información adicional de la factura"
                onChange={(event) =>
                  setObservation(
                    event.target.value,
                  )
                }
              />

              <small className="auction-field-help">
                {observation.length}/500 caracteres
              </small>

              {error && (
                <div
                  className="auction-form-message error"
                  role="alert"
                >
                  <CircleAlert size={19} />
                  <span>{error}</span>
                </div>
              )}

              <div className="social-invoice-security-notice">
                <ShieldCheck size={20} />

                <p>
                  Al registrar la factura, el
                  colaborador y Contabilidad recibirán
                  una notificación. Esta operación no
                  permite modificar el importe
                  adjudicado.
                </p>
              </div>

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  disabled={isRegistering}
                  onClick={closeInvoiceForm}
                >
                  Cancelar
                </button>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={isRegistering}
                >
                  {isRegistering ? (
                    <>
                      <LoaderCircle
                        className="loading-spinner"
                        size={18}
                      />
                      Registrando…
                    </>
                  ) : (
                    <>
                      <ReceiptText size={18} />
                      Registrar factura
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
