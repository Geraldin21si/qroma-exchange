export type UserRole =
  | 'COLLABORATOR'
  | 'IT'
  | 'ACCOUNTING'
  | 'SOCIAL_SERVICES'

export interface UserProfile {
  phone: string
  department: string
  position: string
  bio: string
}

export interface DemoUser {
  email: string
  password: string
  displayName: string
  role: UserRole
  roleLabel: string
  portalPath: string
  profile?: UserProfile
}

export interface AuthSession {
  email: string
  displayName: string
  role: UserRole
  roleLabel: string
  portalPath: string
  profile: UserProfile
}

export interface LoginResult {
  success: boolean
  message?: string
  session?: AuthSession
}
