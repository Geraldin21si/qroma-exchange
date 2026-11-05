import {
  CircleAlert,
  FileText,
  LoaderCircle,
  ShieldCheck,
  WalletCards,
  X,
} from 'lucide-react'
import {
  useState,
  type FormEvent,
} from 'react'
import { reportPayment } from '../../services/paymentService'
import type { AuthSession } from '../../types/auth'
import type {
  Payment,
  Purchase,
} from '../../types/purchase'

interface ReportPaymentModalProps {
  purchase: Purchase
  session: AuthSession
  onClose: () => void
  onPaymentReported: (
    payment: Payment,
  ) => Promise<void> | void
}

function toDateTimeLocal(date: Date) {
  const offset = date.getTimezoneOffset()

  const localDate = new Date(
    date.getTime() - offset * 60_000,
  )

  return localDate.toISOString().slice(0, 16)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

export function ReportPaymentModal({
  purchase,
  session,
  onClose,
  onPaymentReported,
}: ReportPaymentModalProps) {
  const [reportedAmount, setReportedAmount] =
    useState(purchase.amount.toFixed(2))

  const [operationNumber, setOperationNumber] =
    useState('')

  const [financialEntity, setFinancialEntity] =
    useState('')

  const [paymentDate, setPaymentDate] =
    useState(() =>
      toDateTimeLocal(new Date()),
    )

  const [evidenceFileName, setEvidenceFileName] =
    useState('')

  const [observations, setObservations] =
    useState('')

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [error, setError] = useState('')

  const handleEvidenceChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile =
      event.target.files?.[0]

    if (!selectedFile) {
      setEvidenceFileName('')
      return
    }

    const allowedExtensions = [
      '.pdf',
      '.png',
      '.jpg',
      '.jpeg',
    ]

    const normalizedFileName =
      selectedFile.name.toLowerCase()

    const isAllowed = allowedExtensions.some(
      (extension) =>
        normalizedFileName.endsWith(extension),
    )

    if (!isAllowed) {
      event.target.value = ''

      setEvidenceFileName('')

      setError(
        'El comprobante debe ser un archivo PDF, PNG, JPG o JPEG.',
      )

      return
    }

    const maximumSize = 10 * 1024 * 1024

    if (selectedFile.size > maximumSize) {
      event.target.value = ''

      setEvidenceFileName('')

      setError(
        'El comprobante no debe superar los 10 MB.',
      )

      return
    }

    setEvidenceFileName(selectedFile.name)
    setError('')
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')

    const numericAmount =
      Number(reportedAmount)

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      setError(
        'Introduce un importe pagado válido.',
      )

      return
    }

    if (!operationNumber.trim()) {
      setError(
        'El número de operación es obligatorio.',
      )

      return
    }
    if (!financialEntity) {
  setError(
    'Selecciona la entidad financiera.',
  )

  return
}


    if (!paymentDate) {
      setError(
        'La fecha y hora del pago son obligatorias.',
      )

      return
    }

    const paymentDateValue =
      new Date(paymentDate)

    if (
      Number.isNaN(
        paymentDateValue.getTime(),
      )
    ) {
      setError(
        'La fecha del pago no es válida.',
      )

      return
    }

    if (
      paymentDateValue.getTime() >
      Date.now()
    ) {
      setError(
        'La fecha del pago no puede estar en el futuro.',
      )

      return
    }

    if (!evidenceFileName) {
      setError(
        'Selecciona el comprobante del pago.',
      )

      return
    }

    setIsSubmitting(true)

    try {
      const payment = await reportPayment(
        {
          purchaseId: purchase.id,
          reportedAmount: numericAmount,
          operationNumber:
            operationNumber.trim(),
          financialEntity:
            financialEntity.trim() ||
            undefined,
          paymentDate:
            paymentDateValue.toISOString(),
          evidenceFileName,
          observations:
            observations.trim() ||
            undefined,
        },
        session,
      )

      await onPaymentReported(payment)
    } catch (requestError) {
      console.error(
        'No se pudo informar el pago:',
        requestError,
      )

      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar el pago.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="asset-modal-backdrop">
      <section
        className="report-payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-payment-title"
      >
        <div className="asset-modal-heading">
          <div>
            <span>Informar pago</span>

            <h2 id="report-payment-title">
              {purchase.assetName}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Cerrar formulario de pago"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </div>

        <div className="payment-purchase-summary">
          <div>
            <span>Compra</span>

            <strong>{purchase.id}</strong>
          </div>

          <div>
            <span>Importe esperado</span>

            <strong>
              {formatCurrency(purchase.amount)}
            </strong>
          </div>

          <div>
            <span>Activo</span>

            <strong>
              {purchase.assetName}
            </strong>
          </div>

          <div>
            <span>Fecha límite</span>

            <strong>
              {new Date(
                purchase.paymentDueAt,
              ).toLocaleString('es-PE', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </strong>
          </div>
        </div>

        <form
          className="report-payment-form"
          onSubmit={handleSubmit}
        >
          <div className="payment-form-grid">
            <div>
              <label htmlFor="reported-amount">
                Importe pagado
              </label>

              <div className="auction-money-input">
                <span>S/</span>

                <input
                  id="reported-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={reportedAmount}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    setReportedAmount(
                      event.target.value,
                    )

                    setError('')
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="operation-number">
                Número de operación
              </label>

              <input
                id="operation-number"
                type="text"
                maxLength={80}
                value={operationNumber}
                disabled={isSubmitting}
                placeholder="Ejemplo: 123456789"
                onChange={(event) => {
                  setOperationNumber(
                    event.target.value,
                  )

                  setError('')
                }}
              />
            </div>
          </div>

          <div className="payment-form-grid">
<div>
  <label htmlFor="financial-entity">
    Entidad financiera
  </label>

  <select
    id="financial-entity"
    value={financialEntity}
    disabled={isSubmitting}
    required
    onChange={(event) => {
      setFinancialEntity(
        event.target.value,
      )

      setError('')
    }}
  >
    <option value="">
      Selecciona una entidad
    </option>

    <option value="BCP">
      BCP
    </option>

    <option value="BBVA">
      BBVA
    </option>

    <option value="Interbank">
      Interbank
    </option>

    <option value="Scotiabank">
      Scotiabank
    </option>

    <option value="Banco de la Nación">
      Banco de la Nación
    </option>

    <option value="BanBif">
      BanBif
    </option>

    <option value="Banco Pichincha">
      Banco Pichincha
    </option>

    <option value="Banco Falabella">
      Banco Falabella
    </option>

    <option value="Caja Arequipa">
      Caja Arequipa
    </option>

    <option value="Caja Huancayo">
      Caja Huancayo
    </option>

    <option value="Yape">
      Yape
    </option>

    <option value="Plin">
      Plin
    </option>

    <option value="Otro">
      Otro
    </option>
  </select>
</div>


            <div>
              <label htmlFor="payment-date">
                Fecha y hora del pago
              </label>

              <input
                id="payment-date"
                type="datetime-local"
                value={paymentDate}
                disabled={isSubmitting}
                max={toDateTimeLocal(new Date())}
                onChange={(event) => {
                  setPaymentDate(
                    event.target.value,
                  )

                  setError('')
                }}
              />
            </div>
          </div>

          <label htmlFor="payment-evidence">
            Comprobante del pago
          </label>

          <label
            className="payment-evidence-selector"
            htmlFor="payment-evidence"
          >
            <FileText size={21} />

            <div>
              <strong>
                {evidenceFileName ||
                  'Seleccionar comprobante'}
              </strong>

              <span>
                PDF, PNG, JPG o JPEG, máximo 10 MB
              </span>
            </div>
          </label>

          <input
            id="payment-evidence"
            className="payment-evidence-input"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            disabled={isSubmitting}
            onChange={handleEvidenceChange}
          />

          <small className="auction-field-help">
            En esta fase se registra el nombre del
            archivo. La carga automática en SharePoint
            se conectará mediante Microsoft Graph o
            Power Automate.
          </small>

          <label htmlFor="payment-observations">
            Observaciones
          </label>

          <textarea
            id="payment-observations"
            rows={3}
            maxLength={500}
            value={observations}
            disabled={isSubmitting}
            placeholder="Información adicional sobre el pago"
            onChange={(event) =>
              setObservations(
                event.target.value,
              )
            }
          />

          {error && (
            <div
              className="auction-form-message error"
              role="alert"
            >
              <CircleAlert size={19} />
              <span>{error}</span>
            </div>
          )}

          <div className="payment-security-notice">
            <ShieldCheck size={20} />

            <p>
              Al confirmar, el pago quedará pendiente
              de validación por TI. El comprobante no
              se considera aprobado hasta que TI
              finalice la revisión.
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
                  Registrando…
                </>
              ) : (
                <>
                  <WalletCards size={18} />
                  Confirmar pago
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
