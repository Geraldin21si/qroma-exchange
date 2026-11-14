import { SidebarSessionFooter } from '../layout/SidebarSessionFooter'
import {
  Boxes,
  ClipboardList,
  Gavel,
  LayoutDashboard,
  PackageCheck,
  ReceiptText,
  TrendingUp,
  X,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

interface InventorySidebarProps {
  isOpen: boolean
  onClose: () => void
}

interface InventoryMenuItem {
  label: string
  path?: string
  icon: typeof LayoutDashboard
}

const inventoryMenuItems: InventoryMenuItem[] = [
  {
    label: 'Dashboard TI',
    path: '/ti',
    icon: LayoutDashboard,
  },
  {
    label: 'Inventario',
    path: '/ti/inventario',
    icon: Boxes,
  },
  {
  label: 'Publicar subasta',
  path: '/ti/subastas/nueva',
  icon: Gavel,
},

  {
  label: 'Subastas activas',
  icon: TrendingUp,
  path: '/ti/subastas',
},

{
  label: 'Pagos pendientes',
  path: '/ti/pagos',
  icon: ReceiptText,
},

{
  label: 'Entregas',
  path: '/ti/entregas',
  icon: PackageCheck,
},

  {
    label: 'Auditoría',
    path: '/ti/auditoria',
    icon: ClipboardList,
  },
]

export function InventorySidebar({
  isOpen,
  onClose,
}: InventorySidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const handleNavigate = (path?: string) => {
    if (!path) {
      return
    }

    navigate(path)

    if (window.innerWidth <= 900) {
      onClose()
    }
  }

  return (
    <aside
      className={
        isOpen
          ? 'inventory-sidebar open'
          : 'inventory-sidebar'
      }
      aria-label="Navegación del Portal TI"
    >
      <div className="inventory-sidebar-heading">
        <div className="sidebar-brand">
          <div className="brand-mark small">
            QX
          </div>

          <div>
            <strong>Qroma Exchange</strong>
            <span>Portal Operativo TI</span>
          </div>
        </div>

        <button
          className="inventory-sidebar-close"
          type="button"
          aria-label="Cerrar menú"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-navigation">
        {inventoryMenuItems.map((item) => {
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
                handleNavigate(item.path)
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
  )
}
