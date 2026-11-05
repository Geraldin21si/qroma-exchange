import { DeliveriesManagementPage } from './pages/it/DeliveriesManagementPage'
import { SocialServicesInvoicesPage } from './pages/socialservices/SocialServicesInvoicesPage'
import { PaymentsManagementPage } from './pages/it/PaymentsManagementPage'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'
import { PortalDashboard } from './components/layout/PortalDashboard'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AccountingAuctionsPage } from './pages/accounting/AccountingAuctionsPage'
import { LandingPage } from './pages/auth/LandingPage'
import { LoginPage } from './pages/auth/LoginPage'
import { CollaboratorAuctionsPage } from './pages/collaborator/CollaboratorAuctionsPage'
import { CollaboratorBidHistoryPage } from './pages/collaborator/CollaboratorBidHistoryPage'
import { CollaboratorPurchasesPage } from './pages/collaborator/CollaboratorPurchasesPage'
import { AuctionsManagementPage } from './pages/it/AuctionsManagementPage'
import { CreateAuctionPage } from './pages/it/CreateAuctionPage'
import { InventoryPage } from './pages/it/InventoryPage'
import { AuthProvider } from './store/AuthContext'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={<LandingPage />}
          />

          <Route
            path="/login"
            element={<LoginPage />}
          />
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
            path="/contabilidad"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <PortalDashboard role="ACCOUNTING" />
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
            path="/contabilidad/subastas"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <AccountingAuctionsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
