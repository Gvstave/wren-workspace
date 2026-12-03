import { useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AuthContext, useAuth } from '../auth/context'

const STORAGE_KEY = 'wren.authenticatedUser'

function readStoredUser() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)

  function setAuthenticatedUser(nextUser) {
    setUser(nextUser)
    if (nextUser) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser))
    else window.localStorage.removeItem(STORAGE_KEY)
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } finally {
      setUser(null)
      window.localStorage.removeItem(STORAGE_KEY)
    }
  }

  const value = useMemo(() => ({ user, setUser: setAuthenticatedUser, logout }), [user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function RequireAuth({ children }) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/auth" replace state={{ from: location }} />
  return children
}
