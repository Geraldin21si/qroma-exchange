import {
  ArrowRight,
  Boxes,
  Gavel,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'

export function LandingPage() {
  const navigate = useNavigate()
  const { session } = useAuth()

  if (session) {
    return <Navigate to={session.portalPath} replace />
  }

  return (
    <main className="public-page">
      <header className="public-header">
        <div className="brand">
          <div className="brand-mark">QX</div>

          <div className="brand-copy">
            <strong>Qroma Exchange</strong>
            <span>Gestión de activos TI y subastas</span>
          </div>
        </div>

        <span className="environment-badge">
          Ambiente DEV
        </span>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow">
            <Sparkles size={16} />
            Portal interno de Qroma
          </div>

          <h1>Una nueva vida para nuestros activos TI</h1>

          <p>
            Participa en subastas internas y gestiona activos
            tecnológicos de forma segura, transparente y
            controlada.
          </p>

          <button
            className="primary-button"
            type="button"
            onClick={() => navigate('/login')}
          >
            Continuar con Microsoft Entra ID
            <ArrowRight size={18} />
          </button>

          <small>
            Acceso exclusivo para colaboradores autorizados de
            Qroma
          </small>
        </div>

        <div className="hero-panel">
          <article className="feature-card">
            <div className="feature-icon">
              <Gavel size={26} />
            </div>

            <div>
              <strong>Subastas transparentes</strong>
              <span>
                Consulta activos, registra ofertas y sigue cada
                proceso.
              </span>
            </div>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <Boxes size={26} />
            </div>

            <div>
              <strong>Gestión integral</strong>
              <span>
                Inventario, pagos, comprobantes, entregas y
                auditoría.
              </span>
            </div>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <ShieldCheck size={26} />
            </div>

            <div>
              <strong>Acceso controlado</strong>
              <span>
                Cada persona accede únicamente al portal
                correspondiente.
              </span>
            </div>
          </article>
        </div>
      </section>
    </main>
  )
}
