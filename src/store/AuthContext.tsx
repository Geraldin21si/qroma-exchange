import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { CORPORATE_DOMAIN, DEMO_USERS } from '../data/demoUsers'
import type {
  AuthSession,
  LoginResult,
} from '../types/auth'

interface AuthContextValue {
  session: AuthSession | null
  isAuthenticated: boolean
  login: (
    email: string,
    password: string,
  ) => Promise<LoginResult>
  logout: () => void
}

const SESSION_KEY = 'qroma-exchange-session'

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
)

function loadStoredSession(): AuthSession | null {
  const storedSession = localStorage.getItem(SESSION_KEY)

  if (!storedSession) {
    return null
  }

  try {
    return JSON.parse(storedSession) as AuthSession
  } catch {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
}

export function AuthProvider({
  children,
}: {
  children: ReactNode
}) {
  const [session, setSession] = useState<AuthSession | null>(
    loadStoredSession,
  )

  const login = async (
    rawEmail: string,
    password: string,
  ): Promise<LoginResult> => {
    const email = rawEmail.trim().toLowerCase()

    if (!email) {
      return {
        success: false,
        message: 'El correo corporativo es obligatorio',
      }
    }

    if (!password) {
      return {
        success: false,
        message: 'La contraseña es obligatoria',
      }
    }

    if (!email.endsWith(CORPORATE_DOMAIN)) {
      return {
        success: false,
        message:
          'Solo se permiten cuentas corporativas de Qroma',
      }
    }

    const registeredUser = DEMO_USERS.find(
      (user) => user.email === email,
    )

    if (!registeredUser) {
      return {
        success: false,
        message:
          'Usuario no registrado o sin acceso a Qroma Exchange',
      }
    }

    if (registeredUser.password !== password) {
      return {
        success: false,
        message:
          'Contraseña incorrecta. Inténtalo de nuevo',
      }
    }

    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 700)
    })

    const newSession: AuthSession = {
      email: registeredUser.email,
      displayName: registeredUser.displayName,
      role: registeredUser.role,
      roleLabel: registeredUser.roleLabel,
      portalPath: registeredUser.portalPath,
    }

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify(newSession),
    )

    setSession(newSession)

    return {
      success: true,
      session: newSession,
    }
  }

  const logout = () => {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      login,
      logout,
    }),
    [session],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth debe utilizarse dentro de AuthProvider',
    )
  }

  return context
}
