import {
  LogOut,
  PencilLine,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../../store/AuthContext'

interface SidebarSessionFooterProps {
  onEditProfile?: () => void
}

export function SidebarSessionFooter({
  onEditProfile,
}: SidebarSessionFooterProps) {
  const { session, logout } = useAuth()

  if (!session) {
    return null
  }

  const userInitial =
    session.displayName
      .trim()
      .charAt(0)
      .toUpperCase() || 'U'

  return (
    <div className="sidebar-session-footer">
      <div className="sidebar-session-user">
        <div
          className="sidebar-session-avatar"
          aria-hidden="true"
        >
          {userInitial}
        </div>

        <div className="sidebar-session-details">
          <strong>
            {session.displayName}
          </strong>

          <span>
            {session.roleLabel}
          </span>
        </div>
      </div>

      {onEditProfile && (
        <button
          className="sidebar-session-profile"
          type="button"
          onClick={onEditProfile}
          title="Editar perfil"
        >
          <PencilLine size={16} />

          <span>Editar perfil</span>
        </button>
      )}

      <button
        className="sidebar-session-logout"
        type="button"
        onClick={logout}
        title="Cerrar sesión"
      >
        <LogOut size={18} />

        <span>Cerrar sesión</span>
      </button>

      <div className="sidebar-session-environment">
        <ShieldCheck size={15} />

        <span>
          Ambiente DEV protegido
        </span>
      </div>
    </div>
  )
}
