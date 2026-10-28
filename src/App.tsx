import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'
import { PortalDashboard } from './components/layout/PortalDashboard'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { LandingPage } from './pages/auth/LandingPage'
import { LoginPage } from './pages/auth/LoginPage'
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
            path="/colaborador"
            element={
              <ProtectedRoute allowedRole="COLLABORATOR">
                <PortalDashboard role="COLLABORATOR" />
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
            path="/contabilidad"
            element={
              <ProtectedRoute allowedRole="ACCOUNTING">
                <PortalDashboard role="ACCOUNTING" />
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
