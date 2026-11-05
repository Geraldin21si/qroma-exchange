import {
  doc,
  updateDoc,
} from 'firebase/firestore'
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Gavel,
  ImagePlus,
  LoaderCircle,
  Menu,
  PackageCheck,
  ReceiptText,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { InventorySidebar } from '../../components/inventory/InventorySidebar'
import {
  db,
} from '../../config/firebase'
import {
  removeAuctionImage,
  uploadAuctionImage,
  validateAuctionImage,
} from '../../services/auctionImageService'
import { createAuction } from '../../services/auctionService'
import { getInventoryAssets } from '../../services/inventoryService'
import { useAuth } from '../../store/AuthContext'
import type { Auction } from '../../types/auction'
import type { InventoryAsset } from '../../types/inventory'

function toDateTimeLocal(date: Date) {
  const offset = date.getTimezoneOffset()

  const localDate = new Date(
    date.getTime() - offset * 60_000,
  )

  return localDate.toISOString().slice(0, 16)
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

function formatImageSize(size: number) {
  return `${(
    size /
    (1024 * 1024)
  ).toFixed(2)} MB`
}

export function CreateAuctionPage() {
  const navigate = useNavigate()
  const { session } = useAuth()

  const [isSidebarOpen, setIsSidebarOpen] =
    useState(() => window.innerWidth > 900)

  const [assets, setAssets] = useState<
    InventoryAsset[]
  >([])

  const [selectedAssetId, setSelectedAssetId] =
    useState('')

  const [minimumIncrement, setMinimumIncrement] =
    useState('50')

  const [startAt, setStartAt] = useState(() => {
    const initialStart = new Date(
      Date.now() + 5 * 60_000,
    )

    return toDateTimeLocal(initialStart)
  })

  const [endAt, setEndAt] = useState(() => {
    const initialEnd = new Date(
      Date.now() + 24 * 60 * 60_000,
    )

    return toDateTimeLocal(initialEnd)
  })

  const [observations, setObservations] =
    useState('')

  const [
    auctionImageFile,
    setAuctionImageFile,
  ] = useState<File | null>(null)

  const [
    auctionImagePreview,
    setAuctionImagePreview,
  ] = useState('')

  const [isLoading, setIsLoading] =
    useState(true)

  const [isPublishing, setIsPublishing] =
    useState(false)

  const [
    isUploadingImage,
    setIsUploadingImage,
  ] = useState(false)

  const [error, setError] = useState('')

  const [
    imageUploadWarning,
    setImageUploadWarning,
  ] = useState('')

  const [createdAuction, setCreatedAuction] =
    useState<Auction | null>(null)

  const eligibleAssets = useMemo(() => {
    return assets.filter((asset) => {
      return (
        asset.auctionEligibility === 'ELIGIBLE' &&
        asset.assetSituation === 'AVAILABLE' &&
        asset.qromaProposedValue !== undefined &&
        asset.qromaProposedValue > 0
      )
    })
  }, [assets])

  const selectedAsset = useMemo(() => {
    return eligibleAssets.find(
      (asset) => asset.id === selectedAssetId,
    )
  }, [eligibleAssets, selectedAssetId])

  const basePrice =
    selectedAsset?.qromaProposedValue

  const nextMinimumAmount = useMemo(() => {
    if (basePrice === undefined) {
      return undefined
    }

    const increment = Number(minimumIncrement)

    if (
      !Number.isFinite(increment) ||
      increment <= 0
    ) {
      return basePrice
    }

    return basePrice + increment
  }, [basePrice, minimumIncrement])

  useEffect(() => {
    const loadAssets = async () => {
      setIsLoading(true)
      setError('')

      try {
        const storedAssets =
          await getInventoryAssets()

        setAssets(storedAssets)
      } catch (requestError) {
        console.error(
          'No se pudieron cargar los activos:',
          requestError,
        )

        setError(
          'No se pudieron consultar los activos disponibles en Firestore.',
        )
      } finally {
        setIsLoading(false)
      }
    }

    void loadAssets()
  }, [])

  useEffect(() => {
    return () => {
      if (auctionImagePreview) {
        URL.revokeObjectURL(
          auctionImagePreview,
        )
      }
    }
  }, [auctionImagePreview])

  const clearAuctionImage = () => {
    if (auctionImagePreview) {
      URL.revokeObjectURL(
        auctionImagePreview,
      )
    }

    setAuctionImageFile(null)
    setAuctionImagePreview('')

    const imageInput =
      document.getElementById(
        'auction-image',
      ) as HTMLInputElement | null

    if (imageInput) {
      imageInput.value = ''
    }
  }

  const handleAssetChange = (
    value: string,
  ) => {
    setSelectedAssetId(value)
    setError('')
    setImageUploadWarning('')
    setCreatedAuction(null)

    /*
     * La fotografía corresponde a la publicación
     * del activo elegido. Al cambiar el activo se
     * limpia la fotografía anterior.
     */
    clearAuctionImage()
  }

  const handleAuctionImageChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile =
      event.target.files?.[0]

    if (!selectedFile) {
      return
    }

    try {
      validateAuctionImage(selectedFile)

      if (auctionImagePreview) {
        URL.revokeObjectURL(
          auctionImagePreview,
        )
      }

      const temporaryUrl =
        URL.createObjectURL(selectedFile)

      setAuctionImageFile(selectedFile)
      setAuctionImagePreview(temporaryUrl)
      setError('')
      setImageUploadWarning('')
    } catch (requestError) {
      event.target.value = ''

      setAuctionImageFile(null)

      if (auctionImagePreview) {
        URL.revokeObjectURL(
          auctionImagePreview,
        )
      }

      setAuctionImagePreview('')

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La fotografía seleccionada no es válida.',
      )
    }
  }

  const handleRemoveAuctionImage = () => {
    clearAuctionImage()
    setError('')
    setImageUploadWarning('')
  }

  const updateAssetAfterAuctionCreation = () => {
    setAssets((currentAssets) =>
      currentAssets.map((asset) => {
        if (asset.id !== selectedAssetId) {
          return asset
        }

        return {
          ...asset,
          assetSituation: 'IN_AUCTION',
          auctionEligibility:
            'NOT_ELIGIBLE',
          eligibilityReason:
            'El activo ya se encuentra en una subasta',
        }
      }),
    )
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')
    setImageUploadWarning('')
    setCreatedAuction(null)

    if (!session) {
      setError(
        'La sesión ha finalizado. Inicia sesión nuevamente.',
      )

      return
    }

    if (!selectedAssetId || !selectedAsset) {
      setError(
        'Selecciona un activo para publicar la subasta.',
      )

      return
    }

    if (
      selectedAsset.qromaProposedValue ===
        undefined ||
      selectedAsset.qromaProposedValue <= 0
    ) {
      setError(
        'El activo seleccionado no cuenta con un valor propuesto por Qroma válido.',
      )

      return
    }

    const numericMinimumIncrement =
      Number(minimumIncrement)

    if (
      !Number.isFinite(
        numericMinimumIncrement,
      ) ||
      numericMinimumIncrement <= 0
    ) {
      setError(
        'El incremento mínimo debe ser mayor que cero.',
      )

      return
    }

    const startDate = new Date(startAt)
    const endDate = new Date(endAt)

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime())
    ) {
      setError(
        'Selecciona fechas válidas para la subasta.',
      )

      return
    }

    if (
      endDate.getTime() <=
      startDate.getTime()
    ) {
      setError(
        'La fecha de cierre debe ser posterior a la fecha de inicio.',
      )

      return
    }

    if (endDate.getTime() <= Date.now()) {
      setError(
        'La fecha de cierre debe ser posterior a la fecha y hora actuales.',
      )

      return
    }

    setIsPublishing(true)

    let uploadedImageStoragePath = ''

    try {
      const auction = await createAuction(
        {
          assetId: selectedAssetId,
          minimumIncrement:
            numericMinimumIncrement,
          startAt: startDate.toISOString(),
          endAt: endDate.toISOString(),
          observations:
            observations.trim() ||
            undefined,
        },
        session,
      )

      let completedAuction: Auction =
        auction

      /*
       * La imagen es opcional. Si existe, se carga
       * después de crear la subasta para utilizar
       * su identificador en la ruta de Storage.
       */
      if (auctionImageFile) {
        setIsUploadingImage(true)

        try {
          const imageResult =
            await uploadAuctionImage(
              auction.id,
              auctionImageFile,
            )

          uploadedImageStoragePath =
            imageResult.imageStoragePath

          const imageFields = {
            ...imageResult,

            imageUploadedByUserId:
              session.email,

            updatedAt:
              new Date().toISOString(),
          }

          await updateDoc(
            doc(
              db,
              'auctions',
              auction.id,
            ),
            imageFields,
          )

          completedAuction = {
            ...auction,
            ...imageResult,
            imageUploadedByUserId:
              session.email,
            updatedAt:
              imageFields.updatedAt,
          }
        } catch (imageError) {
          console.error(
            'La subasta fue creada, pero no se pudo adjuntar la fotografía:',
            imageError,
          )

          if (uploadedImageStoragePath) {
            try {
              await removeAuctionImage(
                uploadedImageStoragePath,
              )
            } catch (cleanupError) {
              console.error(
                'No se pudo limpiar la imagen incompleta:',
                cleanupError,
              )
            }
          }

          setImageUploadWarning(
            imageError instanceof Error
              ? `La subasta fue creada, pero la fotografía no pudo adjuntarse: ${imageError.message}`
              : 'La subasta fue creada, pero la fotografía no pudo adjuntarse.',
          )
        } finally {
          setIsUploadingImage(false)
        }
      }

      setCreatedAuction(completedAuction)

      updateAssetAfterAuctionCreation()
    } catch (requestError) {
      console.error(
        'No se pudo crear la subasta:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo publicar la subasta.',
      )
    } finally {
      setIsUploadingImage(false)
      setIsPublishing(false)
    }
  }

  const handleCreateAnother = () => {
    setCreatedAuction(null)
    setSelectedAssetId('')
    setMinimumIncrement('50')
    setObservations('')
    setImageUploadWarning('')

    clearAuctionImage()

    const newStartDate = new Date(
      Date.now() + 5 * 60_000,
    )

    const newEndDate = new Date(
      Date.now() + 24 * 60 * 60_000,
    )

    setStartAt(
      toDateTimeLocal(newStartDate),
    )

    setEndAt(
      toDateTimeLocal(newEndDate),
    )

    setError('')
  }

  const publicationIsProcessing =
    isPublishing || isUploadingImage

  return (
    <div
      className={
        isSidebarOpen
          ? 'ti-module-page ti-sidebar-visible'
          : 'ti-module-page'
      }
    >
      <InventorySidebar
        isOpen={isSidebarOpen}
        onClose={() =>
          setIsSidebarOpen(false)
        }
      />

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

      <main className="create-auction-page">
        <header className="create-auction-header">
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
              <button
                type="button"
                className="inventory-back-button"
                onClick={() =>
                  navigate('/ti')
                }
              >
                <ArrowLeft size={18} />
                Volver al Portal TI
              </button>

              <span>
                Portal Operativo TI
              </span>

              <h1>
                Publicar nueva subasta
              </h1>

              <p>
                Selecciona un activo elegible,
                configura las condiciones de
                participación y añade una fotografía
                principal.
              </p>
            </div>
          </div>
        </header>

        <section className="create-auction-layout">
          <form
            className="create-auction-form"
            onSubmit={handleSubmit}
          >
            <div className="auction-form-heading">
              <div className="auction-form-icon">
                <Gavel size={27} />
              </div>

              <div>
                <span>Configuración</span>

                <h2>
                  Datos de la subasta
                </h2>
              </div>
            </div>

            {isLoading && (
              <div className="auction-form-message">
                <LoaderCircle
                  className="loading-spinner"
                  size={19}
                />

                <span>
                  Consultando activos elegibles…
                </span>
              </div>
            )}

            {error && (
              <div
                className="auction-form-message error"
                role="alert"
              >
                <CircleAlert size={19} />
                <span>{error}</span>
              </div>
            )}

            <label htmlFor="auction-asset">
              Activo para subasta
            </label>

            <select
              id="auction-asset"
              value={selectedAssetId}
              disabled={
                isLoading ||
                publicationIsProcessing
              }
              onChange={(event) =>
                handleAssetChange(
                  event.target.value,
                )
              }
            >
              <option value="">
                Selecciona un activo elegible
              </option>

              {eligibleAssets.map((asset) => (
                <option
                  value={asset.id}
                  key={asset.id}
                >
                  {asset.id} ·{' '}
                  {asset.equipmentName}
                </option>
              ))}
            </select>

            {!isLoading &&
              eligibleAssets.length === 0 && (
                <small className="auction-field-help warning">
                  No existen activos disponibles,
                  valorizados y aptos para subasta.
                </small>
              )}

            <div className="auction-form-grid">
              <div>
                <label htmlFor="auction-base-price">
                  Precio base
                </label>

                <div className="auction-money-input readonly">
                  <span>S/</span>

                  <input
                    id="auction-base-price"
                    type="text"
                    value={
                      basePrice !== undefined
                        ? basePrice.toFixed(2)
                        : ''
                    }
                    readOnly
                    aria-readonly="true"
                    placeholder="Selecciona un activo"
                  />
                </div>

                <small className="auction-field-help">
                  Definido automáticamente según
                  el valor propuesto por Qroma.
                </small>
              </div>

              <div>
                <label htmlFor="auction-increment">
                  Incremento mínimo
                </label>

                <div className="auction-money-input">
                  <span>S/</span>

                  <input
                    id="auction-increment"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={minimumIncrement}
                    disabled={
                      publicationIsProcessing
                    }
                    onChange={(event) => {
                      setMinimumIncrement(
                        event.target.value,
                      )

                      setError('')
                    }}
                  />
                </div>

                <small className="auction-field-help">
                  Importe mínimo que debe superar
                  cada nueva oferta.
                </small>
              </div>
            </div>

            <div className="auction-form-grid">
              <div>
                <label htmlFor="auction-start">
                  Inicio
                </label>

                <input
                  id="auction-start"
                  type="datetime-local"
                  value={startAt}
                  disabled={
                    publicationIsProcessing
                  }
                  onChange={(event) => {
                    setStartAt(
                      event.target.value,
                    )

                    setError('')
                  }}
                />
              </div>

              <div>
                <label htmlFor="auction-end">
                  Cierre
                </label>

                <input
                  id="auction-end"
                  type="datetime-local"
                  value={endAt}
                  disabled={
                    publicationIsProcessing
                  }
                  onChange={(event) => {
                    setEndAt(
                      event.target.value,
                    )

                    setError('')
                  }}
                />
              </div>
            </div>

            <label htmlFor="auction-observations">
              Observaciones
            </label>

            <textarea
              id="auction-observations"
              rows={4}
              maxLength={500}
              value={observations}
              disabled={
                publicationIsProcessing
              }
              placeholder="Condiciones o información adicional de la subasta"
              onChange={(event) =>
                setObservations(
                  event.target.value,
                )
              }
            />

            <small className="auction-field-help">
              {observations.length}/500 caracteres
            </small>

            <section className="auction-image-section">
              <div className="auction-image-heading">
                <div>
                  <strong>
                    Fotografía de la subasta
                  </strong>

                  <span>
                    Añade una imagen principal del
                    activo que verán los
                    colaboradores.
                  </span>
                </div>

                <span className="auction-image-optional">
                  Opcional
                </span>
              </div>

              {!auctionImagePreview ? (
                <label
                  className="auction-image-selector"
                  htmlFor="auction-image"
                >
                  <ImagePlus size={27} />

                  <div>
                    <strong>
                      Seleccionar fotografía
                    </strong>

                    <span>
                      JPG, JPEG, PNG o WEBP,
                      máximo 5 MB
                    </span>
                  </div>
                </label>
              ) : (
                <div className="auction-image-selected">
                  <img
                    src={auctionImagePreview}
                    alt={
                      selectedAsset
                        ? `Fotografía de ${selectedAsset.equipmentName}`
                        : 'Vista previa de la fotografía'
                    }
                  />

                  <div className="auction-image-selected-info">
                    <strong>
                      {auctionImageFile?.name}
                    </strong>

                    <span>
                      {auctionImageFile
                        ? formatImageSize(
                            auctionImageFile.size,
                          )
                        : ''}
                    </span>

                    <div>
                      <label
                        className="secondary-action-button"
                        htmlFor="auction-image"
                      >
                        <Upload size={16} />
                        Cambiar
                      </label>

                      <button
                        className="auction-image-remove"
                        type="button"
                        disabled={
                          publicationIsProcessing
                        }
                        onClick={
                          handleRemoveAuctionImage
                        }
                      >
                        <Trash2 size={16} />
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <input
                id="auction-image"
                className="auction-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={
                  publicationIsProcessing
                }
                onChange={
                  handleAuctionImageChange
                }
              />

              <small className="auction-field-help">
                La fotografía se asociará únicamente
                a esta publicación. No se obtiene del
                Excel ni modifica el registro del
                activo.
              </small>
            </section>

            <div className="auction-form-actions">
              <button
                className="secondary-action-button"
                type="button"
                disabled={
                  publicationIsProcessing
                }
                onClick={() =>
                  navigate('/ti')
                }
              >
                Cancelar
              </button>

              <button
                className="primary-button"
                type="submit"
                disabled={
                  publicationIsProcessing ||
                  isLoading ||
                  !selectedAsset ||
                  eligibleAssets.length === 0
                }
              >
                {isUploadingImage ? (
                  <>
                    <LoaderCircle
                      className="loading-spinner"
                      size={18}
                    />
                    Subiendo fotografía…
                  </>
                ) : isPublishing ? (
                  <>
                    <LoaderCircle
                      className="loading-spinner"
                      size={18}
                    />
                    Publicando…
                  </>
                ) : (
                  <>
                    <Gavel size={18} />
                    Publicar subasta
                  </>
                )}
              </button>
            </div>
          </form>

          <aside className="auction-preview">
            <span className="auction-preview-label">
              Vista previa
            </span>

            <div className="auction-preview-image">
              {auctionImagePreview ? (
                <img
                  src={auctionImagePreview}
                  alt={
                    selectedAsset
                      ? `Fotografía de ${selectedAsset.equipmentName}`
                      : 'Activo seleccionado'
                  }
                />
              ) : (
                <div className="auction-preview-placeholder">
                  <ImagePlus size={36} />

                  <span>
                    Añade una fotografía del activo
                  </span>
                </div>
              )}
            </div>

            <h2>
              {selectedAsset?.equipmentName ??
                'Selecciona un activo'}
            </h2>

            {selectedAsset ? (
              <>
                <div className="auction-asset-summary">
                  <PackageCheck size={30} />

                  <div>
                    <strong>
                      {selectedAsset.id}
                    </strong>

                    <span>
                      {selectedAsset.assetCode ??
                        'Sin código de activo'}
                    </span>
                  </div>
                </div>

                <div className="auction-preview-data">
                  <div>
                    <span>
                      Valor de mercado
                    </span>

                    <strong>
                      {formatCurrency(
                        selectedAsset.marketValuation,
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Valor propuesto Qroma
                    </span>

                    <strong>
                      {formatCurrency(
                        selectedAsset.qromaProposedValue,
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>Precio base</span>

                    <strong>
                      {formatCurrency(basePrice)}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Siguiente oferta mínima
                    </span>

                    <strong>
                      {formatCurrency(
                        nextMinimumAmount,
                      )}
                    </strong>
                  </div>
                </div>

                <div className="auction-preview-period">
                  <CalendarClock size={20} />

                  <div>
                    <strong>
                      Periodo configurado
                    </strong>

                    <span>
                      Inicio:{' '}
                      {startAt
                        ? new Date(
                            startAt,
                          ).toLocaleString(
                            'es-PE',
                          )
                        : 'Pendiente'}
                    </span>

                    <span>
                      Cierre:{' '}
                      {endAt
                        ? new Date(
                            endAt,
                          ).toLocaleString(
                            'es-PE',
                          )
                        : 'Pendiente'}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="auction-preview-empty">
                Selecciona un equipo para
                visualizar su fotografía, valores
                y condiciones.
              </div>
            )}
          </aside>
        </section>

        {createdAuction && (
          <div className="asset-modal-backdrop">
            <section
              className="auction-success-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="auction-success-title"
            >
              <div className="auction-success-icon">
                <CheckCircle2 size={40} />
              </div>

              <span>Subasta creada</span>

              <h2 id="auction-success-title">
                {createdAuction.assetName}
              </h2>

              <p>
                La subasta{' '}
                <strong>
                  {createdAuction.id}
                </strong>{' '}
                fue registrada correctamente en
                Firestore.
              </p>

              {createdAuction.imageUrl && (
                <div className="auction-success-image">
                  <img
                    src={
                      createdAuction.imageUrl
                    }
                    alt={
                      createdAuction.assetName
                    }
                  />

                  <span>
                    Fotografía adjuntada
                    correctamente
                  </span>
                </div>
              )}

              {imageUploadWarning && (
                <div
                  className="auction-form-message warning"
                  role="status"
                >
                  <CircleAlert size={19} />
                  <span>
                    {imageUploadWarning}
                  </span>
                </div>
              )}

              <div className="auction-success-data">
                <div>
                  <span>Estado</span>

                  <strong>
                    {createdAuction.status ===
                    'ACTIVE'
                      ? 'Activa'
                      : 'Programada'}
                  </strong>
                </div>

                <div>
                  <span>Precio base</span>

                  <strong>
                    {formatCurrency(
                      createdAuction.basePrice,
                    )}
                  </strong>
                </div>

                <div>
                  <span>Incremento</span>

                  <strong>
                    {formatCurrency(
                      createdAuction.minimumIncrement,
                    )}
                  </strong>
                </div>

                <div>
                  <span>Ofertas</span>
                  <strong>0</strong>
                </div>
              </div>

              <div className="asset-modal-actions">
                <button
                  className="secondary-action-button"
                  type="button"
                  onClick={handleCreateAnother}
                >
                  Crear otra
                </button>

                <button
                  className="primary-button"
                  type="button"
                  onClick={() =>
                    navigate('/ti')
                  }
                >
                  <ReceiptText size={18} />
                  Volver al Portal TI
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
