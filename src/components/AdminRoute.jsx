import { Navigate, Outlet } from 'react-router-dom'

function decodeToken(token) {
  try {
    return JSON.parse(window.atob(token.split('.')[1]))
  } catch {
    return null
  }
}

function isExpired(payload) {
  return Boolean(payload.exp && payload.exp * 1000 < Date.now())
}

export function AdminRoute() {
  const token = window.sessionStorage.getItem('pulseworks_token')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  const payload = decodeToken(token)
  if (!payload) {
    window.sessionStorage.removeItem('pulseworks_token')
    return <Navigate to="/login" replace />
  }

  if (payload.role !== 'admin') {
    return <Navigate to="/employees" replace />
  }

  if (isExpired(payload)) {
    window.sessionStorage.removeItem('pulseworks_token')
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}