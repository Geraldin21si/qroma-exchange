import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'

export function LoginPage() {
  const navigate = useNavigate()
  const { login, session } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  if (session) {
    return <Navigate to={session.portalPath} replace />
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')
    setIsLoading(true)

    const result = await login(email, password)

    setIsLoading(false)

    if (!result.success || !result.session) {
      setError(
        result.message ?? 'No se pudo iniciar sesión',
      )
      return
    }

    navigate(result.session.portalPath, {
      replace: true,
    })
  }

  return (
    <main className="auth-page">
      <button
        className="back-button"
        type="button"
        onClick={() => navigate('/')}
      >
        <ArrowLeft size={18} />
        Volver al inicio
      </button>

      <section className="auth-card">
        <div className="auth-icon">
          <ShieldCheck size={32} />
        </div>

        <div className="auth-heading">
          <span>Qroma Exchange</span>
          <h1>Iniciar sesión</h1>
          <p>
            Acceso exclusivo para colaboradores de Qroma
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">
            Correo corporativo
          </label>

          <div className="input-wrapper">
            <Mail size={18} />

            <input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="usuario@qroma.com.pe"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError('')
              }}
            />
          </div>

          <label htmlFor="password">
            Contraseña
          </label>

          <div className="input-wrapper">
            <LockKeyhole size={18} />

            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
            />

            <button
              className="password-toggle"
              type="button"
              aria-label={
                showPassword
                  ? 'Ocultar contraseña'
                  : 'Mostrar contraseña'
              }
              onClick={() => {
                setShowPassword((current) => !current)
              }}
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="primary-button full-width"
            type="submit"
            disabled={isLoading}
          >
            {isLoading
              ? 'Validando credenciales y permisos…'
              : 'Iniciar sesión'}
          </button>
        </form>

        <div className="security-note">
          <ShieldCheck size={16} />

          <span>
            Autenticación simulada para el MVP. Microsoft Entra
            ID se integrará después de validar la solución.
          </span>
        </div>
      </section>
    </main>
  )
}
