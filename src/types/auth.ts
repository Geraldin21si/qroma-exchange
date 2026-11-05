export type UserRole =
  | 'COLLABORATOR'
  | 'IT'
  | 'ACCOUNTING'
  | 'SOCIAL_SERVICES'

export interface DemoUser {
  email: string
  password: string
  displayName: string
  role: UserRole
  roleLabel: string
  portalPath: string
}

export interface AuthSession {
  email: string
  displayName: string
  role: UserRole
  roleLabel: string
  portalPath: string
}

export interface LoginResult {
  success: boolean
  message?: string
  session?: AuthSession
}
