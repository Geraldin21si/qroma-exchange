import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  useState,
  type FormEvent,
} from 'react'
import { confirmRecipientReceipt } from '../../services/deliveryService'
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

function formatDate(value: string) {
  return new Date(value).toLocaleString(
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
  const [recipientName, setRecipientName] =
    useState(session.displayName)

  const [
    recipientDocument,
    setRecipientDocument,
  ] = useState('')

  const [
    recipientConfirmation,
    setRecipientConfirmation,
  ] = useState(false)

  const [
    recipientObservation,
    setRecipientObservation,
  ] = useState('')

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [error, setError] = useState('')

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')

    if (!recipientName.trim()) {
      setError(
        'El nombre del receptor es obligatorio.',
      )

      return
    }

    if (!recipientDocument.trim()) {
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

    const confirmed = window.confirm(
      'Confirmas que recibiste el activo descrito y que los datos ingresados son correctos?',
    )

    if (!confirmed) {
      return
    }

    setIsSubmitting(true)

    try {
      const confirmedDelivery =
        await confirmRecipientReceipt(
          {
            deliveryId: delivery.id,

            recipientName:
              recipientName.trim(),

            recipientDocument:
              recipientDocument.trim(),

            recipientConfirmation: true,

            recipientObservation:
              recipientObservation.trim() ||
              undefined,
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

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo confirmar la recepción.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="asset-modal-backdrop">
      <section
        className="confirm-receipt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-receipt-title"
      >
        <div className="asset-modal-heading">
          <div>
            <span>
              Confirmar recepción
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

            <strong>{delivery.id}</strong>
          </div>

          <div>
            <span>Fecha programada</span>

            <strong>
              {formatDate(
                delivery.scheduledAt,
              )}
            </strong>
          </div>

          <div>
            <span>Lugar</span>

            <strong>
              {delivery.deliveryLocation}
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
          <label htmlFor="recipient-name">
            Nombre de quien recibe
          </label>

          <input
            id="recipient-name"
            type="text"
            maxLength={180}
            value={recipientName}
            disabled={isSubmitting}
            onChange={(event) => {
              setRecipientName(
                event.target.value,
              )

              setError('')
            }}
          />

          <label htmlFor="recipient-document">
            DNI o identificador corporativo
          </label>

          <input
            id="recipient-document"
            type="text"
            maxLength={80}
            value={recipientDocument}
            disabled={isSubmitting}
            placeholder="Ejemplo: DNI 12345678"
            onChange={(event) => {
              setRecipientDocument(
                event.target.value,
              )

              setError('')
            }}
          />

          <label htmlFor="recipient-observation">
            Observación de recepción
          </label>

          <textarea
            id="recipient-observation"
            rows={3}
            maxLength={500}
            value={recipientObservation}
            disabled={isSubmitting}
            placeholder="Estado del equipo o información adicional"
            onChange={(event) =>
              setRecipientObservation(
                event.target.value,
              )
            }
          />

          <label className="receipt-confirmation-check">
            <input
              type="checkbox"
              checked={recipientConfirmation}
              disabled={isSubmitting}
              onChange={(event) => {
                setRecipientConfirmation(
                  event.target.checked,
                )

                setError('')
              }}
            />

            <span>
              Confirmo que recibí el activo y que
              la información indicada es correcta.
            </span>
          </label>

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
              Esta conformidad quedará vinculada a
              tu cuenta, fecha y hora. TI deberá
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
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    className="loading-spinner"
                    size={18}
                  />
                  Confirmando…
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  Confirmar recepción
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
