import { SidebarSessionFooter } from '../../components/layout/SidebarSessionFooter'
import {
  Bell,
  CheckCircle2,
  CircleAlert,
  Download,
  Eye,
  FileText,
  Gavel,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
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
  canDownloadCollaboratorDocument,
  canOpenCollaboratorDocument,
  downloadCollaboratorDocument,
  getCollaboratorDocumentDescription,
  getCollaboratorDocumentGroups,
  getCollaboratorDocumentLabel,
  getDocumentDisplayDate,
  openCollaboratorDocument,
  type CollaboratorDocument,
  type CollaboratorDocumentStatus,
  type CollaboratorPurchaseDocumentGroup,
} from '../../services/collaboratorDocumentService'
import { useAuth } from '../../store/AuthContext'

interface CollaboratorMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const collaboratorMenuItems: CollaboratorMenuItem[] = [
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

const documentStatusLabels: Record<
  CollaboratorDocumentStatus,
  string
> = {
  PENDING_REQUEST: 'Pendiente de solicitud',
  REQUESTED: 'Solicitada',
  ISSUED: 'Emitida',
  AVAILABLE: 'Disponible',
  OBSERVED: 'Observada',
  GENERATING: 'Generando documento',
  FAILED: 'Error de generación',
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

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function getStatusClass(
  status: CollaboratorDocumentStatus,
) {
  if (
    status === 'AVAILABLE' ||
    status === 'ISSUED'
  ) {
    return 'status-chip success'
  }

  if (
    status === 'FAILED' ||
    status === 'OBSERVED'
  ) {
    return 'status-chip danger'
  }

  return 'status-chip warning'
}

function getDocumentIcon(
  document: CollaboratorDocument,
) {
  if (
    document.documentType ===
      'QROMA_PURCHASE_RECEIPT' ||
    document.documentType ===
      'DELIVERY_ACT'
  ) {
    return ShieldCheck
  }

  return FileText
}

function getDocumentCategoryClass(
  document: CollaboratorDocument,
) {
  switch (document.documentType) {
    case 'QROMA_PURCHASE_RECEIPT':
      return 'qroma'

    case 'DELIVERY_ACT':
      return 'delivery'

    case 'OFFICIAL_INVOICE':
    case 'OFFICIAL_RECEIPT':
    default:
      return 'official'
  }
}

interface DocumentRowProps {
  document: CollaboratorDocument
  downloadingDocumentId: string
  onDetail: (
    document: CollaboratorDocument,
  ) => void
  onOpen: (
    document: CollaboratorDocument,
  ) => void
  onDownload: (
    document: CollaboratorDocument,
  ) => void
}

function DocumentRow({
  document,
  downloadingDocumentId,
  onDetail,
  onOpen,
  onDownload,
}: DocumentRowProps) {
  const Icon = getDocumentIcon(document)

  const canOpen =
    canOpenCollaboratorDocument(document)

  const canDownload =
    canDownloadCollaboratorDocument(document)

  const isDownloading =
    downloadingDocumentId === document.id

  return (
    <article
      className={
        `collaborator-purchase-document-row ${getDocumentCategoryClass(
          document,
        )}`
      }
    >
      <div className="collaborator-document-type-icon">
        <Icon size={23} />
      </div>

      <div className="collaborator-document-main">
        <div className="collaborator-document-title-row">
          <div>
            <span>
              {getCollaboratorDocumentLabel(
                document,
              )}
            </span>

            <strong>
              {document.documentNumber ??
                document.id}
            </strong>
          </div>

          <span
            className={getStatusClass(
              document.status,
            )}
          >
            {
              documentStatusLabels[
                document.status
              ]
            }
          </span>
        </div>

        <p>
          {getCollaboratorDocumentDescription(
            document,
          )}
        </p>

        <div className="collaborator-document-metadata">
          <span>
            Fecha:{' '}
            <strong>
              {formatDate(
                getDocumentDisplayDate(
                  document,
                ),
              )}
            </strong>
          </span>

          <span>
            Archivo:{' '}
            <strong>
              {document.fileName ??
                'Pendiente'}
            </strong>
          </span>

          {document.verificationCode && (
            <span>
              Verificación:{' '}
              <strong>
                {
                  document.verificationCode
                }
              </strong>
            </span>
          )}
        </div>

        {document.status === 'FAILED' &&
          document.failureReason && (
            <div className="document-availability-warning">
              <CircleAlert size={17} />

              <span>
                {document.failureReason}
              </span>
            </div>
          )}

        {document.status === 'AVAILABLE' &&
          !canOpen && (
            <div className="document-availability-warning">
              <CircleAlert size={17} />

              <span>
                El documento está registrado,
                pero no contiene una URL válida
                para visualizarlo.
              </span>
            </div>
          )}
      </div>

      <div className="collaborator-document-row-actions">
        <button
          className="secondary-action-button"
          type="button"
          onClick={() => onDetail(document)}
        >
          Ver detalle
        </button>

        <button
          className="secondary-action-button"
          type="button"
          disabled={!canOpen}
          onClick={() => onOpen(document)}
        >
          <Eye size={17} />
          Ver PDF
        </button>

        <button
          className="primary-button"
          type="button"
          disabled={
            !canDownload ||
            isDownloading
          }
          onClick={() =>
            onDownload(document)
          }
        >
          {isDownloading ? (
            <>
              <LoaderCircle
                className="loading-spinner"
                size={17}
              />
              Descargando…
            </>
          ) : (
            <>
              <Download size={17} />
              Descargar
            </>
          )}
        </button>
      </div>
    </article>
  )
}

export function CollaboratorDocumentsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()

  const [
    isSidebarOpen,
    setIsSidebarOpen,
  ] = useState(
    () => window.innerWidth > 900,
  )

  const [groups, setGroups] =
    useState<
      CollaboratorPurchaseDocumentGroup[]
    >([])

  const [
    selectedDocument,
    setSelectedDocument,
  ] = useState<
    CollaboratorDocument | null
  >(null)

  const [
    pdfDocument,
    setPdfDocument,
  ] = useState<
    CollaboratorDocument | null
  >(null)

  const [
    statusFilter,
    setStatusFilter,
  ] = useState('ALL')

  const [
    documentTypeFilter,
    setDocumentTypeFilter,
  ] = useState('ALL')

  const [isLoading, setIsLoading] =
    useState(true)

  const [
    downloadingDocumentId,
    setDownloadingDocumentId,
  ] = useState('')

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const loadDocuments =
    useCallback(async () => {
      if (!session) {
        return
      }

      setIsLoading(true)
      setError('')

      try {
        const storedGroups =
          await getCollaboratorDocumentGroups(
            session.email,
          )

        setGroups(storedGroups)

        setSelectedDocument(
          (currentDocument) => {
            if (!currentDocument) {
              return null
            }

            return (
              storedGroups
                .flatMap(
                  (group) =>
                    group.documents,
                )
                .find(
                  (document) =>
                    document.id ===
                    currentDocument.id,
                ) ?? null
            )
          },
        )

        setPdfDocument(
          (currentDocument) => {
            if (!currentDocument) {
              return null
            }

            return (
              storedGroups
                .flatMap(
                  (group) =>
                    group.documents,
                )
                .find(
                  (document) =>
                    document.id ===
                    currentDocument.id,
                ) ?? null
            )
          },
        )
      } catch (requestError) {
        console.error(
          'No se pudieron cargar los documentos:',
          requestError,
        )

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron consultar tus facturas, comprobantes y actas.',
        )
      } finally {
        setIsLoading(false)
      }
    }, [session])

  useEffect(() => {
    void loadDocuments()
  }, [loadDocuments])

  const documents = useMemo(
    () =>
      groups.flatMap(
        (group) => group.documents,
      ),
    [groups],
  )

  const filteredGroups =
    useMemo(() => {
      return groups
        .map((group) => {
          const filteredDocuments =
            group.documents.filter(
              (document) => {
                const statusMatches =
                  statusFilter ===
                    'ALL' ||
                  document.status ===
                    statusFilter

                const typeMatches =
                  documentTypeFilter ===
                    'ALL' ||
                  document.documentType ===
                    documentTypeFilter

                return (
                  statusMatches &&
                  typeMatches
                )
              },
            )

          return {
            ...group,

            officialDocuments:
              filteredDocuments.filter(
                (document) =>
                  document.documentType ===
                    'OFFICIAL_INVOICE' ||
                  document.documentType ===
                    'OFFICIAL_RECEIPT',
              ),

            qromaDocuments:
              filteredDocuments.filter(
                (document) =>
                  document.documentType ===
                  'QROMA_PURCHASE_RECEIPT',
              ),

            deliveryDocuments:
              filteredDocuments.filter(
                (document) =>
                  document.documentType ===
                  'DELIVERY_ACT',
              ),

            documents:
              filteredDocuments,
          }
        })
        .filter(
          (group) =>
            group.documents.length > 0,
        )
    }, [
      groups,
      statusFilter,
      documentTypeFilter,
    ])

  const metrics = useMemo(() => {
    return {
      purchases:
        groups.length,

      total:
        documents.length,

      available:
        documents.filter(
          (document) =>
            document.status ===
            'AVAILABLE',
        ).length,

      official:
        documents.filter(
          (document) =>
            document.documentType ===
              'OFFICIAL_INVOICE' ||
            document.documentType ===
              'OFFICIAL_RECEIPT',
        ).length,

      internal:
        documents.filter(
          (document) =>
            document.documentType ===
              'QROMA_PURCHASE_RECEIPT' ||
            document.documentType ===
              'DELIVERY_ACT',
        ).length,
    }
  }, [documents, groups.length])

  const handleOpenDocument = (
    document: CollaboratorDocument,
  ) => {
    setError('')
    setMessage('')

    try {
      openCollaboratorDocument(
        document,
      )

      setSelectedDocument(null)
      setPdfDocument(document)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo abrir el documento.',
      )
    }
  }

  const handleDownloadDocument =
    async (
      document: CollaboratorDocument,
    ) => {
      setDownloadingDocumentId(
        document.id,
      )

      setError('')
      setMessage('')

      try {
        await downloadCollaboratorDocument(
          document,
        )

        setMessage(
          `Se inició la descarga de ${
            document.fileName ??
            getCollaboratorDocumentLabel(
              document,
            )
          }.`,
        )
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo descargar el documento.',
        )
      } finally {
        setDownloadingDocumentId('')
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

      <main className="collaborator-documents-page">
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
                Portal del Colaborador
              </span>

              <h1>
                Facturas y boletas
              </h1>

              <p>
                Consulta los documentos oficiales,
                comprobantes internos y actas de
                entrega asociados a tus compras.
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
            <PackageCheck size={22} />

            <div>
              <strong>
                {metrics.purchases}
              </strong>

              <span>
                Compras con documentos
              </span>
            </div>
          </article>

          <article>
            <ReceiptText size={22} />

            <div>
              <strong>
                {metrics.total}
              </strong>

              <span>
                Total de documentos
              </span>
            </div>
          </article>

          <article>
            <CheckCircle2 size={22} />

            <div>
              <strong>
                {metrics.available}
              </strong>

              <span>Disponibles</span>
            </div>
          </article>

          <article>
            <ShieldCheck size={22} />

            <div>
              <strong>
                {metrics.internal}
              </strong>

              <span>
                Documentos Qroma
              </span>
            </div>
          </article>
        </section>

        <section className="collaborator-auctions-toolbar">
          <div>
            <strong>
              Mis documentos
            </strong>

            <span>
              Los documentos se organizan por
              compra y solo son visibles para tu
              cuenta.
            </span>
          </div>

          <div className="collaborator-documents-actions">
            <select
              value={documentTypeFilter}
              aria-label="Filtrar por tipo de documento"
              onChange={(event) =>
                setDocumentTypeFilter(
                  event.target.value,
                )
              }
            >
              <option value="ALL">
                Todos los tipos
              </option>

              <option value="OFFICIAL_INVOICE">
                Facturas oficiales
              </option>

              <option value="OFFICIAL_RECEIPT">
                Boletas oficiales
              </option>

              <option value="QROMA_PURCHASE_RECEIPT">
                Comprobantes Qroma
              </option>

              <option value="DELIVERY_ACT">
                Actas de entrega
              </option>
            </select>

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

              <option value="REQUESTED">
                Solicitados
              </option>

              <option value="ISSUED">
                Emitidos
              </option>

              <option value="AVAILABLE">
                Disponibles
              </option>

              <option value="OBSERVED">
                Observados
              </option>

              <option value="GENERATING">
                Generando
              </option>

              <option value="FAILED">
                Error
              </option>
            </select>

            <button
              className="secondary-action-button"
              type="button"
              disabled={isLoading}
              onClick={() => {
                void loadDocuments()
              }}
            >
              <RefreshCw size={18} />
              Actualizar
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
              Consultando tus documentos…
            </span>
          </div>
        ) : filteredGroups.length === 0 ? (
          <section className="collaborator-auctions-empty">
            <ReceiptText size={42} />

            <h2>
              No tienes documentos
            </h2>

            <p>
              Las facturas, comprobantes y actas
              asociados a tus compras aparecerán
              aquí.
            </p>
          </section>
        ) : (
          <section className="collaborator-purchase-document-groups">
            {filteredGroups.map(
              (group) => (
                <article
                  className="collaborator-purchase-document-group"
                  key={group.purchaseId}
                >
                  <div className="collaborator-purchase-document-header">
                    <div className="collaborator-purchase-document-asset">
                      <div className="collaborator-document-icon">
                        <PackageCheck size={27} />
                      </div>

                      <div>
                        <span>
                          {group.assetCode ??
                            group.assetId}
                        </span>

                        <h2>
                          {group.assetName}
                        </h2>

                        <small>
                          Compra:{' '}
                          {group.purchaseId}
                        </small>
                      </div>
                    </div>

                    <div className="collaborator-purchase-document-amount">
                      <span>
                        Importe de compra
                      </span>

                      <strong>
                        {formatCurrency(
                          group.amount,
                        )}
                      </strong>

                      <small>
                        {
                          group.documents
                            .length
                        }{' '}
                        documento
                        {group.documents
                          .length === 1
                          ? ''
                          : 's'}
                      </small>
                    </div>
                  </div>

                  {group.officialDocuments
                    .length > 0 && (
                    <section className="collaborator-document-section">
                      <div className="collaborator-document-section-title">
                        <FileText size={19} />

                        <div>
                          <strong>
                            Documentos oficiales
                          </strong>

                          <span>
                            Facturas o boletas
                            registradas por
                            Servicios Sociales.
                          </span>
                        </div>
                      </div>

                      <div className="collaborator-document-section-list">
                        {group.officialDocuments.map(
                          (document) => (
                            <DocumentRow
                              key={
                                document.id
                              }
                              document={
                                document
                              }
                              downloadingDocumentId={
                                downloadingDocumentId
                              }
                              onDetail={
                                setSelectedDocument
                              }
                              onOpen={
                                handleOpenDocument
                              }
                              onDownload={(
                                selectedValue,
                              ) => {
                                void handleDownloadDocument(
                                  selectedValue,
                                )
                              }}
                            />
                          ),
                        )}
                      </div>
                    </section>
                  )}

                  {group.qromaDocuments
                    .length > 0 && (
                    <section className="collaborator-document-section">
                      <div className="collaborator-document-section-title">
                        <ShieldCheck size={19} />

                        <div>
                          <strong>
                            Comprobantes Qroma
                            Exchange
                          </strong>

                          <span>
                            Constancias internas
                            generadas y verificadas
                            automáticamente.
                          </span>
                        </div>
                      </div>

                      <div className="collaborator-document-section-list">
                        {group.qromaDocuments.map(
                          (document) => (
                            <DocumentRow
                              key={
                                document.id
                              }
                              document={
                                document
                              }
                              downloadingDocumentId={
                                downloadingDocumentId
                              }
                              onDetail={
                                setSelectedDocument
                              }
                              onOpen={
                                handleOpenDocument
                              }
                              onDownload={(
                                selectedValue,
                              ) => {
                                void handleDownloadDocument(
                                  selectedValue,
                                )
                              }}
                            />
                          ),
                        )}
                      </div>
                    </section>
                  )}

                  {group.deliveryDocuments
                    .length > 0 && (
                    <section className="collaborator-document-section">
                      <div className="collaborator-document-section-title">
                        <PackageCheck size={19} />

                        <div>
                          <strong>
                            Actas de entrega
                          </strong>

                          <span>
                            Evidencias internas de
                            recepción y validación
                            de TI.
                          </span>
                        </div>
                      </div>

                      <div className="collaborator-document-section-list">
                        {group.deliveryDocuments.map(
                          (document) => (
                            <DocumentRow
                              key={
                                document.id
                              }
                              document={
                                document
                              }
                              downloadingDocumentId={
                                downloadingDocumentId
                              }
                              onDetail={
                                setSelectedDocument
                              }
                              onOpen={
                                handleOpenDocument
                              }
                              onDownload={(
                                selectedValue,
                              ) => {
                                void handleDownloadDocument(
                                  selectedValue,
                                )
                              }}
                            />
                          ),
                        )}
                      </div>
                    </section>
                  )}
                </article>
              ),
            )}
          </section>
        )}
      </main>

      {selectedDocument && (
        <div className="asset-modal-backdrop">
          <section
            className="collaborator-document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-detail-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>
                  {getCollaboratorDocumentLabel(
                    selectedDocument,
                  )}
                </span>

                <h2 id="document-detail-title">
                  {selectedDocument.documentNumber ??
                    selectedDocument.id}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() =>
                  setSelectedDocument(
                    null,
                  )
                }
              >
                <X size={21} />
              </button>
            </div>

            <div className="collaborator-document-summary">
              <div>
                <span>Estado</span>

                <strong>
                  {
                    documentStatusLabels[
                      selectedDocument.status
                    ]
                  }
                </strong>
              </div>

              <div>
                <span>Tipo</span>

                <strong>
                  {getCollaboratorDocumentLabel(
                    selectedDocument,
                  )}
                </strong>
              </div>

              <div>
                <span>Importe</span>

                <strong>
                  {formatCurrency(
                    selectedDocument.amount,
                  )}
                </strong>
              </div>

              <div>
                <span>Activo</span>

                <strong>
                  {
                    selectedDocument.assetName
                  }
                </strong>
              </div>

              <div>
                <span>
                  Código del activo
                </span>

                <strong>
                  {selectedDocument.assetCode ??
                    selectedDocument.assetId}
                </strong>
              </div>

              <div>
                <span>Compra</span>

                <strong>
                  {
                    selectedDocument.purchaseId
                  }
                </strong>
              </div>

              <div>
                <span>Fecha</span>

                <strong>
                  {formatDate(
                    getDocumentDisplayDate(
                      selectedDocument,
                    ),
                  )}
                </strong>
              </div>

              <div>
                <span>Archivo</span>

                <strong>
                  {selectedDocument.fileName ??
                    'Pendiente'}
                </strong>
              </div>

              <div>
                <span>
                  Código de verificación
                </span>

                <strong>
                  {selectedDocument.verificationCode ??
                    selectedDocument.documentId ??
                    'Sin información'}
                </strong>
              </div>

              <div>
                <span>Versión</span>

                <strong>
                  {selectedDocument.version ??
                    'Sin información'}
                </strong>
              </div>
            </div>

            {selectedDocument.sha256 && (
              <div className="collaborator-document-observation">
                <strong>
                  Integridad SHA-256
                </strong>

                <p className="document-hash">
                  {selectedDocument.sha256}
                </p>
              </div>
            )}

            {selectedDocument.observation && (
              <div className="collaborator-document-observation">
                <strong>
                  Información del documento
                </strong>

                <p>
                  {
                    selectedDocument.observation
                  }
                </p>
              </div>
            )}

            {selectedDocument.failureReason && (
              <div className="document-availability-warning">
                <CircleAlert size={18} />

                <span>
                  {
                    selectedDocument.failureReason
                  }
                </span>
              </div>
            )}

            <div className="document-security-notice">
              <ShieldCheck size={20} />

              <p>
                Este documento está vinculado a tu
                cuenta y a la compra indicada. Los
                documentos generados por Qroma
                Exchange contienen un código de
                verificación y un hash de
                integridad.
              </p>
            </div>

            <div className="asset-modal-actions">
              <button
                className="secondary-action-button"
                type="button"
                onClick={() =>
                  setSelectedDocument(
                    null,
                  )
                }
              >
                Cerrar
              </button>

              <button
                className="secondary-action-button"
                type="button"
                disabled={
                  !canOpenCollaboratorDocument(
                    selectedDocument,
                  )
                }
                onClick={() =>
                  handleOpenDocument(
                    selectedDocument,
                  )
                }
              >
                <Eye size={17} />
                Ver PDF
              </button>

              <button
                className="primary-button"
                type="button"
                disabled={
                  !canDownloadCollaboratorDocument(
                    selectedDocument,
                  ) ||
                  downloadingDocumentId ===
                    selectedDocument.id
                }
                onClick={() => {
                  void handleDownloadDocument(
                    selectedDocument,
                  )
                }}
              >
                {downloadingDocumentId ===
                selectedDocument.id ? (
                  <>
                    <LoaderCircle
                      className="loading-spinner"
                      size={17}
                    />
                    Descargando…
                  </>
                ) : (
                  <>
                    <Download size={17} />
                    Descargar PDF
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}

      {pdfDocument &&
        pdfDocument.documentUrl && (
          <div className="asset-modal-backdrop">
            <section
              className="qroma-pdf-viewer-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="qroma-pdf-title"
            >
              <div className="asset-modal-heading">
                <div>
                  <span>
                    {getCollaboratorDocumentLabel(
                      pdfDocument,
                    )}
                  </span>

                  <h2 id="qroma-pdf-title">
                    {pdfDocument.documentNumber ??
                      pdfDocument.id}
                  </h2>
                </div>

                <button
                  type="button"
                  aria-label="Cerrar visor PDF"
                  onClick={() =>
                    setPdfDocument(null)
                  }
                >
                  <X size={21} />
                </button>
              </div>

              <div className="qroma-pdf-viewer-information">
                <div>
                  <span>Activo</span>

                  <strong>
                    {pdfDocument.assetName}
                  </strong>
                </div>

                <div>
                  <span>Importe</span>

                  <strong>
                    {formatCurrency(
                      pdfDocument.amount,
                    )}
                  </strong>
                </div>

                <div>
                  <span>Compra</span>

                  <strong>
                    {pdfDocument.purchaseId}
                  </strong>
                </div>

                <div>
                  <span>Verificación</span>

                  <strong>
                    {pdfDocument.verificationCode ??
                      'Documento oficial'}
                  </strong>
                </div>
              </div>

              <div className="qroma-pdf-frame">
                <iframe
                  src={pdfDocument.documentUrl}
                  title={`${getCollaboratorDocumentLabel(
                    pdfDocument,
                  )} ${
                    pdfDocument.documentNumber ??
                    pdfDocument.id
                  }`}
                />
              </div>

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  onClick={() =>
                    setPdfDocument(null)
                  }
                >
                  Cerrar
                </button>

                <button
                  className="primary-button"
                  type="button"
                  disabled={
                    !canDownloadCollaboratorDocument(
                      pdfDocument,
                    ) ||
                    downloadingDocumentId ===
                      pdfDocument.id
                  }
                  onClick={() => {
                    void handleDownloadDocument(
                      pdfDocument,
                    )
                  }}
                >
                  {downloadingDocumentId ===
                  pdfDocument.id ? (
                    <>
                      <LoaderCircle
                        className="loading-spinner"
                        size={17}
                      />
                      Descargando…
                    </>
                  ) : (
                    <>
                      <Download size={17} />
                      Descargar PDF
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>
        )}
    </div>
  )
}
