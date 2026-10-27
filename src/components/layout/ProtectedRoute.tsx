import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'
import type { UserRole } from '../../types/auth'

interface ProtectedRouteProps {
    allowedRole: UserRole
    children: ReactNode
}

export function ProtectedRoute({
    allowedRole,
    children,
}: ProtectedRouteProps) {
    const { session, isAuthenticated } = useAuth()

    if (!isAuthenticated || !session) {
        return <Navigate to="/login" replace />
    }

    if (session.role !== allowedRole) {
        return <Navigate to={session.portalPath} replace />
    }

    return children
}
