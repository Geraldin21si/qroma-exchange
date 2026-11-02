import { InventoryImportButton } from '../../components/inventory/InventoryImportButton'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  CircleAlert,
  Eye,
  Gavel,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
} from 'lucide-react'


import { useNavigate } from 'react-router-dom'
import { useInventoryAssets } from '../../services/useInventoryAssets'
import { useAuth } from '../../store/AuthContext'
import type {
  AssetSituation,
  InventoryAsset,
  ValuationStatus,
} from '../../types/inventory'

const situationLabels: Record<AssetSituation, string> = {
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Asignado',
  NOT_LOCATED: 'No localizado',
  LOST: 'Extraviado',
  SOLD: 'Vendido',
  ENVIRONMENTAL_DISPOSAL: 'Baja ambiental',
  IN_AUCTION: 'En subasta',
  RESERVED: 'Reservado',
  DELIVERED: 'Entregado',
}


const valuationLabels: Record<ValuationStatus, string> = {
  VALUED: 'Valorizado',
  NOT_VALUED: 'Sin valorización',
  INCOMPLETE: 'Valorización incompleta',
}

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

function getSituationClass(situation: AssetSituation) {
  if (situation === 'AVAILABLE') {
    return 'status-chip success'
  }

  if (
    situation === 'LOST' ||
    situation === 'NOT_LOCATED' ||
    situation === 'ENVIRONMENTAL_DISPOSAL'
  ) {
    return 'status-chip danger'
  }

  return 'status-chip warning'
}

function getOperationalStatusLabel(
  asset: InventoryAsset,
) {
  if (asset.operationalStatus === 'OPERATIONAL') {
    return 'Operativo'
  }

  if (asset.operationalStatus === 'INOPERATIVE') {
    return 'Inoperativo'
  }

  return 'Pendiente de revisión'
}

function getPhysicalConditionLabel(
  asset: InventoryAsset,
) {
  if (asset.physicalCondition === 'GOOD') {
    return 'Buen estado'
  }

  if (asset.physicalCondition === 'MEDIUM') {
    return 'Estado medio'
  }

  if (asset.physicalCondition === 'OBSERVED') {
    return 'Observado'
  }

  return 'No informado'
}

export function InventoryPage() {
  const navigate = useNavigate()
  const { session, logout } = useAuth()
  
  const [isSidebarOpen, setIsSidebarOpen] =
  useState(() => window.innerWidth > 900)

  const {
    assets,
    isLoading,
    isSynchronizing,
    error,
    refreshInventory,
    synchronizeInventory,
  } = useInventoryAssets()

  const [searchTerm, setSearchTerm] = useState('')
  const [situationFilter, setSituationFilter] =
    useState<string>('ALL')
  const [valuationFilter, setValuationFilter] =
    useState<string>('ALL')
  const [selectedAsset, setSelectedAsset] =
    useState<InventoryAsset | null>(null)
  const [message, setMessage] = useState('')

  const filteredAssets = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()

    return assets.filter((asset) => {
      const matchesSearch =
        !search ||
        asset.id.toLowerCase().includes(search) ||
        asset.equipmentName.toLowerCase().includes(search) ||
        asset.brand.toLowerCase().includes(search) ||
        asset.model.toLowerCase().includes(search) ||
        asset.imei?.toLowerCase().includes(search) ||
        asset.assetCode?.toLowerCase().includes(search)

      const matchesSituation =
        situationFilter === 'ALL' ||
        asset.assetSituation === situationFilter

      const matchesValuation =
        valuationFilter === 'ALL' ||
        asset.valuationStatus === valuationFilter

      return (
        matchesSearch &&
        matchesSituation &&
        matchesValuation
      )
    })
  }, [
    assets,
    searchTerm,
    situationFilter,
    valuationFilter,
  ])

  const metrics = useMemo(() => {
    return {
      total: assets.length,
      available: assets.filter(
        (asset) =>
          asset.assetSituation === 'AVAILABLE',
      ).length,
      valued: assets.filter(
        (asset) =>
          asset.valuationStatus === 'VALUED',
      ).length,
      eligible: assets.filter(
        (asset) =>
          asset.auctionEligibility === 'ELIGIBLE',
      ).length,
      observed: assets.filter(
        (asset) =>
          asset.auctionEligibility === 'NOT_ELIGIBLE',
      ).length,
    }
  }, [assets])

  const handleSynchronize = async () => {
    setMessage('')

    try {
      await synchronizeInventory()

      setMessage(
        'Inventario sincronizado correctamente con Firestore.',
      )
    } catch {
      setMessage(
        'No se pudo sincronizar el inventario con Firestore.',
      )
    }
  }

  const handleRefresh = async () => {
    setMessage('')

    try {
      await refreshInventory()

      setMessage(
        'Inventario actualizado correctamente desde Firestore.',
      )
    } catch {
      setMessage(
        'No se pudo actualizar el inventario desde Firestore.',
      )
    }
  }

  const handlePublish = (asset: InventoryAsset) => {
    if (asset.auctionEligibility !== 'ELIGIBLE') {
      setMessage(
        asset.eligibilityReason ??
          'El activo no cumple los requisitos de publicación.',
      )
      return
    }

    setMessage(
      `${asset.id} ha sido seleccionado para configurar una nueva subasta.`,
    )
  }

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
            isSidebarOpen
              ? 'Ocultar menú lateral'
              : 'Mostrar menú lateral'
          }
          aria-expanded={isSidebarOpen}
          onClick={() =>
            setIsSidebarOpen(
              (currentValue) => !currentValue,
            )
          }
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
          <h1>Inventario de activos</h1>
        </div>
      </div>

      <div className="inventory-user-actions">

          <div>
            <strong>{session?.displayName}</strong>
            <span>{session?.roleLabel}</span>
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

      <main className="inventory-content">
        <section className="inventory-introduction">
          <div>
            <span className="inventory-eyebrow">
              Fuente de referencia: Excel de SharePoint
            </span>

            <h2>Inventario tecnológico de Qroma</h2>

            <p>
              Consulta la condición, valorización, custodia y
              elegibilidad de los activos antes de publicarlos
              en una subasta interna.
            </p>
          </div>

          <div className="inventory-actions">
            <InventoryImportButton
  onImported={refreshInventory}
  onMessage={setMessage}
/>


            <button
              className="secondary-action-button"
              type="button"
              disabled={isLoading}
              onClick={() => {
                void handleRefresh()
              }}
            >
              <Search size={18} />

              {isLoading
                ? 'Consultando…'
                : 'Actualizar datos'}
            </button>

            <button
              className="primary-button"
              type="button"
              disabled={isSynchronizing}
              onClick={() => {
                void handleSynchronize()
              }}
            >
              <Boxes size={18} />

              {isSynchronizing
                ? 'Sincronizando…'
                : 'Sincronizar inventario'}
            </button>
          </div>
        </section>

        {isLoading && (
          <div
            className="inventory-message"
            role="status"
          >
            <CircleAlert size={18} />

            <span>
              Consultando inventario almacenado en
              Firestore…
            </span>
          </div>
        )}

        {error && (
          <div
            className="inventory-message"
            role="alert"
          >
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div
            className="inventory-message"
            role="status"
          >
            <CircleAlert size={18} />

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
    <Boxes size={22} />

    <div>
      <strong>{metrics.total}</strong>
      <span>Total de activos</span>
    </div>
  </article>

  <article>
    <CheckCircle2 size={22} />

    <div>
      <strong>{metrics.available}</strong>
      <span>Disponibles</span>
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
    <Gavel size={22} />

    <div>
      <strong>{metrics.eligible}</strong>
      <span>Aptos para subasta</span>
    </div>
  </article>

  <article>
    <ShieldAlert size={22} />

    <div>
      <strong>{metrics.observed}</strong>
      <span>Observados</span>
    </div>
  </article>
</section>


        <section className="inventory-panel">
          <div className="inventory-toolbar">
            <div className="inventory-search">
              <Search size={18} />

              <input
                type="search"
                placeholder="Buscar por código, equipo, modelo o IMEI"
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(event.target.value)
                }
              />
            </div>

            <select
              value={situationFilter}
              aria-label="Filtrar por situación"
              onChange={(event) =>
                setSituationFilter(event.target.value)
              }
            >
              <option value="ALL">
                Todas las situaciones
              </option>

              <option value="AVAILABLE">
                Disponible
              </option>

              <option value="ASSIGNED">
                Asignado
              </option>

              <option value="NOT_LOCATED">
                No localizado
              </option>

              <option value="LOST">
                Extraviado
              </option>

              <option value="SOLD">
                Vendido
              </option>

              <option value="ENVIRONMENTAL_DISPOSAL">
                Baja ambiental
              </option>
              <option value="IN_AUCTION">
  En subasta
</option>

<option value="RESERVED">
  Reservado
</option>

<option value="DELIVERED">
  Entregado
</option>

            </select>

            <select
              value={valuationFilter}
              aria-label="Filtrar por valorización"
              onChange={(event) =>
                setValuationFilter(event.target.value)
              }
            >
              <option value="ALL">
                Todas las valorizaciones
              </option>

              <option value="VALUED">
                Valorizado
              </option>

              <option value="NOT_VALUED">
                Sin valorización
              </option>

              <option value="INCOMPLETE">
                Valorización incompleta
              </option>
            </select>
          </div>

          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Equipo</th>
                  <th>Situación</th>
                  <th>Estado técnico</th>
                  <th>Valor de mercado</th>
                  <th>Valor Qroma</th>
                  <th>Subasta</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {filteredAssets.map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <strong>{asset.id}</strong>

                      <span>
                        {asset.assetCode ??
                          'Sin código de activo'}
                      </span>
                    </td>

                    <td>
                      <strong>
                        {asset.equipmentName}
                      </strong>

                      <span>
                        {asset.imei ??
                          'IMEI no informado'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={getSituationClass(
                          asset.assetSituation,
                        )}
                      >
                        {
                          situationLabels[
                            asset.assetSituation
                          ]
                        }
                      </span>
                    </td>

                    <td>
                      <strong>
                        {getOperationalStatusLabel(asset)}
                      </strong>

                      <span>
                        {getPhysicalConditionLabel(asset)}
                      </span>
                    </td>

                    <td>
                      <strong>
                        {formatCurrency(
                          asset.marketValuation,
                        )}
                      </strong>

                      <span>
                        {
                          valuationLabels[
                            asset.valuationStatus
                          ]
                        }
                      </span>
                    </td>

                    <td>
                      <strong>
                        {formatCurrency(
                          asset.qromaProposedValue,
                        )}
                      </strong>

                      <span>
                        {asset.accountingSupport ??
                          'Sin sustento'}
                      </span>
                    </td>

                    <td>
                      {asset.auctionEligibility ===
                      'ELIGIBLE' ? (
                        <span className="status-chip success">
                          Apto
                        </span>
                      ) : (
                        <div className="eligibility-block">
                          <span className="status-chip danger">
                            No elegible
                          </span>

                          <small>
                            {asset.eligibilityReason}
                          </small>
                        </div>
                      )}
                    </td>

                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          title="Ver detalle"
                          onClick={() =>
                            setSelectedAsset(asset)
                          }
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          type="button"
                          title={
                            asset.auctionEligibility ===
                            'ELIGIBLE'
                              ? 'Publicar en subasta'
                              : 'Activo no elegible'
                          }
                          disabled={
                            asset.auctionEligibility !==
                            'ELIGIBLE'
                          }
                          onClick={() =>
                            handlePublish(asset)
                          }
                        >
                          <Gavel size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!isLoading &&
              filteredAssets.length === 0 && (
                <div className="inventory-empty">
                  No se encontraron activos con los
                  filtros seleccionados.
                </div>
              )}
          </div>
        </section>
      </main>

      {selectedAsset && (
        <div className="asset-modal-backdrop">
          <section
            className="asset-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-detail-title"
          >
            <div className="asset-modal-heading">
              <div>
                <span>Detalle del activo</span>

                <h2 id="asset-detail-title">
                  {selectedAsset.equipmentName}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() =>
                  setSelectedAsset(null)
                }
              >
                ×
              </button>
            </div>

            <div className="asset-detail-grid">
              <div>
                <span>ID interno</span>
                <strong>{selectedAsset.id}</strong>
              </div>

              <div>
                <span>Código de activo</span>

                <strong>
                  {selectedAsset.assetCode ??
                    'No informado'}
                </strong>
              </div>

              <div>
                <span>Marca y modelo</span>

                <strong>
                  {selectedAsset.brand}{' '}
                  {selectedAsset.model}
                </strong>
              </div>

              <div>
                <span>IMEI</span>

                <strong>
                  {selectedAsset.imei ??
                    'No informado'}
                </strong>
              </div>

              <div>
                <span>Custodia</span>

                <strong>
                  {selectedAsset.custodyLocation ??
                    'No informada'}
                </strong>
              </div>

              <div>
                <span>Estado operativo</span>

                <strong>
                  {getOperationalStatusLabel(
                    selectedAsset,
                  )}
                </strong>
              </div>

              <div>
                <span>Estado físico</span>

                <strong>
                  {getPhysicalConditionLabel(
                    selectedAsset,
                  )}
                </strong>
              </div>

              <div>
                <span>Valor de mercado</span>

                <strong>
                  {formatCurrency(
                    selectedAsset.marketValuation,
                  )}
                </strong>
              </div>

              <div>
                <span>Valor propuesto Qroma</span>

                <strong>
                  {formatCurrency(
                    selectedAsset.qromaProposedValue,
                  )}
                </strong>
              </div>

              <div>
                <span>Estado de sincronización</span>

                <strong>
                  {
                    selectedAsset.synchronizationStatus
                  }
                </strong>
              </div>
            </div>

            {selectedAsset.eligibilityReason && (
              <div className="asset-observation">
                <ShieldAlert size={19} />

                <div>
                  <strong>Observación</strong>

                  <p>
                    {selectedAsset.eligibilityReason}
                  </p>
                </div>
              </div>
            )}

            <div className="asset-modal-actions">
              <button
                className="secondary-action-button"
                type="button"
                onClick={() =>
                  setSelectedAsset(null)
                }
              >
                Cerrar
              </button>

              <button
                className="primary-button"
                type="button"
                disabled={
                  selectedAsset.auctionEligibility !==
                  'ELIGIBLE'
                }
                onClick={() => {
                  handlePublish(selectedAsset)
                  setSelectedAsset(null)
                }}
              >
                <Gavel size={18} />
                Publicar en subasta
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
