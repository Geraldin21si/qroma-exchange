import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'
import { PortalDashboard } from './components/layout/PortalDashboard'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AccountingAuctionsPage } from './pages/accounting/AccountingAuctionsPage'
import {
  AccountingAuditPage,
  AccountingInventoryPage,
  AccountingInvoicesPage,
  AccountingPaymentsPage,
} from './pages/accounting/AccountingReadOnlyPages'
import { LandingPage } from './pages/auth/LandingPage'
import { LoginPage } from './pages/auth/LoginPage'
import { CollaboratorAuctionsPage } from './pages/collaborator/CollaboratorAuctionsPage'
import { CollaboratorBidHistoryPage } from './pages/collaborator/CollaboratorBidHistoryPage'
import { CollaboratorDocumentsPage } from './pages/collaborator/CollaboratorDocumentsPage'
import { CollaboratorNotificationsPage } from './pages/collaborator/CollaboratorNotificationsPage'
import { CollaboratorPurchasesPage } from './pages/collaborator/CollaboratorPurchasesPage'
import { AuctionsManagementPage } from './pages/it/AuctionsManagementPage'
import { AuditsManagementPage } from './pages/it/AuditsManagementPage'
import { CreateAuctionPage } from './pages/it/CreateAuctionPage'
import { DeliveriesManagementPage } from './pages/it/DeliveriesManagementPage'
import { InventoryPage } from './pages/it/InventoryPage'
import { PaymentsManagementPage } from './pages/it/PaymentsManagementPage'
import { SocialServicesInvoicesPage } from './pages/socialservices/SocialServicesInvoicesPage'
import {
  SocialServicesAuditPage,
  SocialServicesIssuedInvoicesPage,
  SocialServicesNotificationsPage,
} from './pages/socialservices/SocialServicesReadOnlyPages'
import { AuthProvider } from './store/AuthContext'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Rutas públicas */}

          <Route
            path="/"
            element={<LandingPage />}
          />

          <Route
            path="/login"
            element={<LoginPage />}
          />

          {/* Portal del Colaborador */}

          <Route
            path="/colaborador"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <PortalDashboard role="COLLABORATOR" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/colaborador/subastas"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <CollaboratorAuctionsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/colaborador/ofertas"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <CollaboratorBidHistoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/colaborador/compras"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <CollaboratorPurchasesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/colaborador/documentos"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <CollaboratorDocumentsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/colaborador/notificaciones"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <CollaboratorNotificationsPage />
              </ProtectedRoute>
            }
          />

          {/* Portal de TI */}

          <Route
            path="/ti"
            element={
              <ProtectedRoute allowedRole="IT">
                <PortalDashboard role="IT" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/inventario"
            element={
              <ProtectedRoute allowedRole="IT">
                <InventoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/subastas/nueva"
            element={
              <ProtectedRoute allowedRole="IT">
                <CreateAuctionPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/subastas"
            element={
              <ProtectedRoute allowedRole="IT">
                <AuctionsManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/pagos"
            element={
              <ProtectedRoute allowedRole="IT">
                <PaymentsManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/entregas"
            element={
              <ProtectedRoute allowedRole="IT">
                <DeliveriesManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ti/auditoria"
            element={
              <ProtectedRoute allowedRole="IT">
                <AuditsManagementPage />
              </ProtectedRoute>
            }
          />

          {/* Portal de Contabilidad */}

          <Route
            path="/contabilidad"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <PortalDashboard role="ACCOUNTING" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contabilidad/subastas"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingAuctionsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contabilidad/inventario"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingInventoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contabilidad/pagos"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingPaymentsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contabilidad/comprobantes"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingInvoicesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contabilidad/auditoria"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingAuditPage />
              </ProtectedRoute>
            }
          />

          {/* Portal de Servicios Sociales */}

          <Route
            path="/servicios-sociales"
            element={
              <ProtectedRoute allowedRole="SOCIAL_SERVICES">
                <PortalDashboard role="SOCIAL_SERVICES" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/servicios-sociales/facturas"
            element={
              <ProtectedRoute allowedRole="SOCIAL_SERVICES">
                <SocialServicesInvoicesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/servicios-sociales/facturas-emitidas"
            element={
              <ProtectedRoute allowedRole="SOCIAL_SERVICES">
                <SocialServicesIssuedInvoicesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/servicios-sociales/notificaciones"
            element={
              <ProtectedRoute allowedRole="SOCIAL_SERVICES">
                <SocialServicesNotificationsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/servicios-sociales/auditoria"
            element={
              <ProtectedRoute allowedRole="SOCIAL_SERVICES">
                <SocialServicesAuditPage />
              </ProtectedRoute>
            }
          />

          {/* Ruta no encontrada */}

          <Route
            path="*"
            element={
              <Navigate
                to="/"
                replace
              />
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
