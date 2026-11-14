import {
  BriefcaseBusiness,
  Building2,
  Mail,
  MessageSquareText,
  Phone,
  Save,
  UserRound,
  X,
} from 'lucide-react'
import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useAuth } from '../../store/AuthContext'
import type {
  UserProfile,
} from '../../types/auth'

interface ProfileEditorModalProps {
  isOpen: boolean
  onClose: () => void
}

const emptyProfile: UserProfile = {
  phone: '',
  department: '',
  position: '',
  bio: '',
}

export function ProfileEditorModal({
  isOpen,
  onClose,
}: ProfileEditorModalProps) {
  const { session, updateProfile } = useAuth()
  const [form, setForm] = useState<UserProfile>(emptyProfile)

  useEffect(() => {
    if (!isOpen || !session) {
      return
    }

    setForm({
      phone: session.profile.phone ?? '',
      department: session.profile.department ?? '',
      position: session.profile.position ?? '',
      bio: session.profile.bio ?? '',
    })
  }, [isOpen, session])

  if (!isOpen || !session) {
    return null
  }

  const handleFieldChange =
    (field: keyof UserProfile) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const nextValue = event.target.value

      setForm((currentForm) => ({
        ...currentForm,
        [field]: nextValue,
      }))
    }

  const corporateFieldsLocked =
    'Se sincroniza desde Microsoft Entra ID y queda bloqueado para mantener la identidad corporativa.'

  const handleSubmit = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    updateProfile(form)
    onClose()
  }

  return (
    <div className="profile-modal-backdrop">
      <div
        className="profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
      >
        <div className="profile-modal-header">
          <div>
            <span>Mi perfil</span>
            <h2 id="profile-modal-title">
              Editar datos personales
            </h2>
          </div>

          <button
            type="button"
            className="close-modal-button"
            aria-label="Cerrar editor de perfil"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form
          className="profile-form"
          onSubmit={handleSubmit}
        >
          <div className="profile-form-row">
            <label className="profile-field disabled-field">
              <span>
                <UserRound size={16} />
                Nombre completo
              </span>

              <input
                type="text"
                value={session.displayName}
                readOnly
                disabled
                title={corporateFieldsLocked}
              />
            </label>

            <label className="profile-field disabled-field">
              <span>
                <Mail size={16} />
                Correo corporativo
              </span>

              <input
                type="email"
                value={session.email}
                readOnly
                disabled
                title={corporateFieldsLocked}
              />
            </label>
          </div>

          <div className="profile-form-row">
            <label className="profile-field">
              <span>
                <Phone size={16} />
                Teléfono
              </span>

              <input
                type="tel"
                value={form.phone}
                placeholder="Ej. 999 123 456"
                onChange={handleFieldChange('phone')}
              />
            </label>

            <label className="profile-field">
              <span>
                <Building2 size={16} />
                Departamento
              </span>

              <input
                type="text"
                value={form.department}
                placeholder="Ej. Operaciones"
                onChange={handleFieldChange('department')}
              />
            </label>
          </div>

          <div className="profile-form-row">
            <label className="profile-field disabled-field">
              <span>
                <BriefcaseBusiness size={16} />
                Cargo / posición
              </span>

              <input
                type="text"
                value={session.profile.position}
                readOnly
                disabled
                title={corporateFieldsLocked}
              />
            </label>
          </div>

          <label className="profile-field full-width">
            <span>
              <MessageSquareText size={16} />
              Biografía / detalle
            </span>

            <textarea
              rows={4}
              value={form.bio}
              placeholder="Comparte información adicional para facilitar la colaboración y la atención del equipo..."
              onChange={handleFieldChange('bio')}
            />
          </label>

          <div className="profile-modal-actions">
            <button
              type="button"
              className="secondary-action-button"
              onClick={onClose}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="primary-button"
            >
              <Save size={18} />
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
