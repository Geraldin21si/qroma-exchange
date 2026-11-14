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
  UserProfile,
} from '../types/auth'

interface AuthContextValue {
  session: AuthSession | null
  isAuthenticated: boolean
  login: (
    email: string,
    password: string,
  ) => Promise<LoginResult>
  logout: () => void
  updateProfile: (
    profile: Partial<UserProfile>,
  ) => void
}

const defaultProfile: UserProfile = {
  phone: '',
  department: '',
  position: '',
  bio: '',
}

function getCorporateDisplayName(email: string) {
  const localPart = email.split('@')[0] ?? 'usuario'

  return localPart
    .replace(/[._-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((segment) => {
      const normalized = segment.toLowerCase()

      if (normalized === 'ti') {
        return 'TI'
      }

      if (normalized === 'qa') {
        return 'QA'
      }

      return normalized.charAt(0).toUpperCase() + normalized.slice(1)
    })
    .join(' ') || 'Usuario'
}

function getCorporatePosition(email: string) {
  const normalizedEmail = email.toLowerCase()

  if (normalizedEmail.includes('ti')) {
    return 'Especialista TI'
  }

  if (normalizedEmail.includes('contabilidad')) {
    return 'Analista de Contabilidad'
  }

  if (
    normalizedEmail.includes('social') ||
    normalizedEmail.includes('servicio')
  ) {
    return 'Especialista de Servicios Sociales'
  }

  if (normalizedEmail.includes('colaborador')) {
    return 'Colaborador'
  }

  return 'Usuario corporativo'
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
    const parsedSession = JSON.parse(storedSession) as Partial<AuthSession>

    if (!parsedSession.email) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }

    return {
      email: parsedSession.email,
      displayName: parsedSession.displayName ?? 'Usuario',
      role: parsedSession.role ?? 'COLLABORATOR',
      roleLabel: parsedSession.roleLabel ?? 'Colaborador',
      portalPath: parsedSession.portalPath ?? '/colaborador',
      profile: {
        phone: parsedSession.profile?.phone ?? '',
        department: parsedSession.profile?.department ?? '',
        position: parsedSession.profile?.position ?? '',
        bio: parsedSession.profile?.bio ?? '',
      },
    }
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

    const corporateDisplayName =
      registeredUser.displayName ||
      getCorporateDisplayName(registeredUser.email)

    const corporatePosition =
      registeredUser.profile?.position ||
      getCorporatePosition(registeredUser.email)

    const newSession: AuthSession = {
      email: registeredUser.email,
      displayName: corporateDisplayName,
      role: registeredUser.role,
      roleLabel: registeredUser.roleLabel,
      portalPath: registeredUser.portalPath,
      profile: {
        phone: registeredUser.profile?.phone ?? defaultProfile.phone,
        department: registeredUser.profile?.department ?? defaultProfile.department,
        position: corporatePosition,
        bio: registeredUser.profile?.bio ?? defaultProfile.bio,
      },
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

  const updateProfile = (profile: Partial<UserProfile>) => {
    setSession((currentSession) => {
      if (!currentSession) {
        return currentSession
      }

      const nextSession: AuthSession = {
        ...currentSession,
        profile: {
          phone: profile.phone ?? currentSession.profile.phone,
          department: profile.department ?? currentSession.profile.department,
          position: currentSession.profile.position,
          bio: profile.bio ?? currentSession.profile.bio,
        },
      }

      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession))

      return nextSession
    })
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      login,
      logout,
      updateProfile,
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
