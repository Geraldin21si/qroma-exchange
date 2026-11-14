import {
  CheckCircle2,
  CircleAlert,
  Eraser,
  LoaderCircle,
  PenLine,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  SignatureCanvas,
  type SignatureCanvasHandle,
} from '../signature/SignatureCanvas'
import { confirmRecipientReceipt } from '../../services/deliveryService'
import {
  deleteRecipientSignature,
  uploadRecipientSignature,
} from '../../services/deliverySignatureService'
import type { AuthSession } from '../../types/auth'
import type { Delivery } from '../../types/purchase'

interface ConfirmReceiptModalProps {
  delivery: Delivery

  session: AuthSession

  onClose: () => void

  onConfirmed: (
    delivery: Delivery,
  ) => Promise<void> | void
}

function formatDate(
  value: string,
) {
  const date = new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value
  }

  return date.toLocaleString(
    'es-PE',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

export function ConfirmReceiptModal({
  delivery,
  session,
  onClose,
  onConfirmed,
}: ConfirmReceiptModalProps) {
  const signatureReference =
    useRef<
      SignatureCanvasHandle | null
    >(null)

  const [
    recipientName,
    setRecipientName,
  ] = useState(
    session.displayName,
  )

  const [
    recipientDocument,
    setRecipientDocument,
  ] = useState('')

  const [
    recipientConfirmation,
    setRecipientConfirmation,
  ] = useState(false)

  const [
    recipientAcceptedTerms,
    setRecipientAcceptedTerms,
  ] = useState(false)

  const [
    recipientObservation,
    setRecipientObservation,
  ] = useState('')

  const [
    signatureIsEmpty,
    setSignatureIsEmpty,
  ] = useState(true)

  const [
    uploadProgress,
    setUploadProgress,
  ] = useState(0)

  const [
    isSubmitting,
    setIsSubmitting,
  ] = useState(false)

  const [error, setError] =
    useState('')

  const clearSignature = () => {
    signatureReference.current
      ?.clear()

    setSignatureIsEmpty(true)

    setError('')
  }

  const handleSubmit = async (
    event:
      FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')

    const normalizedName =
      recipientName.trim()

    const normalizedDocument =
      recipientDocument.trim()

    if (!normalizedName) {
      setError(
        'El nombre del receptor es obligatorio.',
      )

      return
    }

    if (!normalizedDocument) {
      setError(
        'El documento o identificador corporativo es obligatorio.',
      )

      return
    }

    if (!recipientConfirmation) {
      setError(
        'Debes confirmar que recibiste el activo.',
      )

      return
    }

    if (
      !recipientAcceptedTerms
    ) {
      setError(
        'Debes aceptar la declaración de conformidad y firma electrónica.',
      )

      return
    }

    if (
      signatureIsEmpty ||
      signatureReference.current
        ?.isEmpty()
    ) {
      setError(
        'Dibuja tu firma antes de continuar.',
      )

      return
    }

    const confirmed =
      window.confirm(
        '¿Confirmas que recibiste el activo, que la información ingresada es correcta y que la firma representa tu conformidad?',
      )

    if (!confirmed) {
      return
    }

    setIsSubmitting(true)
    setUploadProgress(0)

    let uploadedStoragePath:
      string | undefined

    try {
      const signatureBlob =
        await signatureReference
          .current
          ?.exportBlob()

      if (!signatureBlob) {
        throw new Error(
          'No se pudo obtener la firma.',
        )
      }

      const uploadedSignature =
        await uploadRecipientSignature(
          delivery.id,
          signatureBlob,
          setUploadProgress,
        )

      uploadedStoragePath =
        uploadedSignature
          .signatureStoragePath

      const confirmedDelivery =
        await confirmRecipientReceipt(
          {
            deliveryId:
              delivery.id,

            recipientName:
              normalizedName,

            recipientDocument:
              normalizedDocument,

            recipientConfirmation:
              true,

            recipientObservation:
              recipientObservation
                .trim() ||
              undefined,

            recipientSignatureUrl:
              uploadedSignature
                .signatureUrl,

            recipientSignatureStoragePath:
              uploadedSignature
                .signatureStoragePath,

            recipientSignatureFileName:
              uploadedSignature
                .signatureFileName,

            recipientSignatureContentType:
              uploadedSignature
                .signatureContentType,

            recipientSignatureUploadedAt:
              uploadedSignature
                .signatureUploadedAt,

            recipientAcceptedTerms:
              true,
          },

          session,
        )

      await onConfirmed(
        confirmedDelivery,
      )
    } catch (requestError) {
      console.error(
        'No se pudo confirmar la recepción:',
        requestError,
      )

      /*
       * Si se cargó una firma pero Firestore
       * rechazó la confirmación, limpiamos el
       * archivo para evitar una firma huérfana.
       */
      if (
        uploadedStoragePath
      ) {
        await deleteRecipientSignature(
          uploadedStoragePath,
        )
      }

      setError(
        requestError instanceof
          Error
          ? requestError.message
          : 'No se pudo confirmar la recepción.',
      )
    } finally {
      setIsSubmitting(false)
      setUploadProgress(0)
    }
  }

  return (
    <div className="asset-modal-backdrop">
      <section
        className="confirm-receipt-modal signature-enabled"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-receipt-title"
      >
        <div className="asset-modal-heading">
          <div>
            <span>
              Confirmar y firmar recepción
            </span>

            <h2 id="confirm-receipt-title">
              {delivery.assetName}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Cerrar confirmación"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </div>

        <div className="receipt-delivery-summary">
          <div>
            <span>Entrega</span>

            <strong>
              {delivery.id}
            </strong>
          </div>

          <div>
            <span>
              Fecha programada
            </span>

            <strong>
              {formatDate(
                delivery.scheduledAt,
              )}
            </strong>
          </div>

          <div>
            <span>Lugar</span>

            <strong>
              {
                delivery.deliveryLocation
              }
            </strong>
          </div>

          <div>
            <span>Compra</span>

            <strong>
              {delivery.purchaseId}
            </strong>
          </div>
        </div>

        <form
          className="confirm-receipt-form"
          onSubmit={handleSubmit}
        >
          <div className="receipt-identity-grid">
            <div>
              <label htmlFor="recipient-name">
                Nombre de quien recibe
              </label>

              <input
                id="recipient-name"
                type="text"
                maxLength={180}
                value={recipientName}
                disabled={
                  isSubmitting
                }
                onChange={(event) => {
                  setRecipientName(
                    event.target.value,
                  )

                  setError('')
                }}
              />
            </div>

            <div>
              <label htmlFor="recipient-document">
                DNI o identificador corporativo
              </label>

              <input
                id="recipient-document"
                type="text"
                maxLength={80}
                value={
                  recipientDocument
                }
                disabled={
                  isSubmitting
                }
                placeholder="Ejemplo: DNI 12345678"
                onChange={(event) => {
                  setRecipientDocument(
                    event.target.value,
                  )

                  setError('')
                }}
              />
            </div>
          </div>

          <label htmlFor="recipient-observation">
            Observación de recepción
          </label>

          <textarea
            id="recipient-observation"
            rows={3}
            maxLength={500}
            value={
              recipientObservation
            }
            disabled={isSubmitting}
            placeholder="Estado del equipo, accesorios o información adicional"
            onChange={(event) =>
              setRecipientObservation(
                event.target.value,
              )
            }
          />

          <small className="auction-field-help">
            {recipientObservation.length}/500
            caracteres
          </small>

          <div className="signature-field">
            <div className="signature-field-heading">
              <div>
                <PenLine size={20} />

                <div>
                  <strong>
                    Firma del colaborador
                  </strong>

                  <span>
                    Dibuja la firma con el mouse,
                    pantalla táctil o lápiz digital.
                  </span>
                </div>
              </div>

              <button
                className="secondary-action-button"
                type="button"
                disabled={
                  isSubmitting ||
                  signatureIsEmpty
                }
                onClick={
                  clearSignature
                }
              >
                <Eraser size={17} />
                Borrar firma
              </button>
            </div>

            <div className="signature-canvas-container">
              <SignatureCanvas
                ref={
                  signatureReference
                }
                disabled={
                  isSubmitting
                }
                onChange={(
                  isEmpty,
                ) => {
                  setSignatureIsEmpty(
                    isEmpty,
                  )

                  setError('')
                }}
              />

              {signatureIsEmpty && (
                <span className="signature-placeholder">
                  Firma dentro de este recuadro
                </span>
              )}
            </div>

            <div className="signature-line-information">
              <span>
                Firma de:
              </span>

              <strong>
                {recipientName ||
                  session.displayName}
              </strong>

              <span>
                Cuenta:
              </span>

              <strong>
                {session.email}
              </strong>
            </div>
          </div>

          <label className="receipt-confirmation-check">
            <input
              type="checkbox"
              checked={
                recipientConfirmation
              }
              disabled={
                isSubmitting
              }
              onChange={(event) => {
                setRecipientConfirmation(
                  event.target.checked,
                )

                setError('')
              }}
            />

            <span>
              Confirmo que recibí el activo
              descrito, incluyendo los accesorios
              informados, y que revisé su estado.
            </span>
          </label>

          <label className="receipt-confirmation-check signature-terms">
            <input
              type="checkbox"
              checked={
                recipientAcceptedTerms
              }
              disabled={
                isSubmitting
              }
              onChange={(event) => {
                setRecipientAcceptedTerms(
                  event.target.checked,
                )

                setError('')
              }}
            />

            <span>
              Declaro que la firma dibujada fue
              realizada por mí y autorizo su uso
              en el acta interna de entrega de
              Qroma Exchange.
            </span>
          </label>

          {isSubmitting &&
            uploadProgress > 0 && (
              <div className="signature-upload-progress">
                <div>
                  <span>
                    Guardando firma
                  </span>

                  <strong>
                    {uploadProgress}%
                  </strong>
                </div>

                <progress
                  max={100}
                  value={
                    uploadProgress
                  }
                />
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

          <div className="receipt-security-notice">
            <ShieldCheck size={20} />

            <p>
              La firma quedará vinculada a tu
              cuenta, a esta entrega y a la fecha
              de confirmación. Después de firmar
              no podrás reemplazarla. TI deberá
              realizar la validación final para
              cerrar la operación.
            </p>
          </div>

          <div className="asset-modal-actions">
            <button
              className="secondary-action-button"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancelar
            </button>

            <button
              className="primary-button"
              type="submit"
              disabled={
                isSubmitting ||
                signatureIsEmpty ||
                !recipientConfirmation ||
                !recipientAcceptedTerms
              }
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    className="loading-spinner"
                    size={18}
                  />

                  {uploadProgress < 100
                    ? `Guardando firma ${uploadProgress}%`
                    : 'Confirmando recepción…'}
                </>
              ) : (
                <>
                  <CheckCircle2
                    size={18}
                  />
                  Firmar y confirmar
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
