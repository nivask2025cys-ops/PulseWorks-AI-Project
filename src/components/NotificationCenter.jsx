import { useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { useLocation } from 'react-router-dom'
import { Bell, CheckCheck, X } from 'lucide-react'

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : undefined

export function NotificationCenter() {
  const location = useLocation()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const token = window.sessionStorage.getItem('pulseworks_token')
  const unread = useMemo(() => items.filter(item => !item.readAt).length, [items])

  useEffect(() => {
    if (!token) {
      return undefined
    }

    let active = true
    fetch(`${API}/notifications`, { headers: { Authorization: `Bearer ${token}` } })
      .then(response => response.ok ? response.json() : [])
      .then(data => { if (active && Array.isArray(data)) setItems(data) })
      .catch(() => {})

    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] })
    socket.on('notification:new', notification => {
      if (!active) return
      setItems(current => [notification, ...current.filter(item => item._id !== notification._id)].slice(0, 50))
      setToast(notification)
      window.setTimeout(() => setToast(current => current?._id === notification._id ? null : current), 5000)
    })
    socket.on('data:changed', () => window.dispatchEvent(new CustomEvent('pulseworks:data-changed')))

    return () => {
      active = false
      socket.disconnect()
    }
  }, [token, location.pathname])

  async function markRead(item) {
    if (item.readAt) return
    try {
      const response = await fetch(`${API}/notifications/${item._id}/read`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const updated = await response.json()
        setItems(current => current.map(value => value._id === updated._id ? updated : value))
      }
    } catch { /* Keep the notification visible if the request fails. */ }
  }

  async function markAllRead() {
    try {
      const response = await fetch(`${API}/notifications/read-all`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) setItems(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
    } catch { /* Retry from the panel when the API is available. */ }
  }

  if (!token) return null

  return (
    <>
      <div className="fixed right-5 top-5 z-[70]">
        <button onClick={() => setOpen(value => !value)} aria-label="Notifications" className="relative grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg hover:bg-slate-50">
          <Bell size={19} />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
        </button>
        {open && <section className="absolute right-0 mt-3 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div><h2 className="font-semibold text-slate-900">Notifications</h2><p className="text-xs text-slate-500">{unread} unread</p></div>
            <button onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600"><CheckCheck size={14} /> Mark all read</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">No notifications yet.</p> : items.map(item => <button key={item._id} onClick={() => markRead(item)} className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${item.readAt ? 'bg-white' : 'bg-indigo-50/60'}`}>
              <span className="flex items-start justify-between gap-2"><span className="text-sm font-semibold text-slate-900">{item.title}</span>{!item.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-indigo-600" />}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">{item.message}</span>
              <span className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</span>
            </button>)}
          </div>
        </section>}
      </div>
      {toast && <div role="status" className="fixed bottom-5 right-5 z-[80] flex max-w-sm gap-3 rounded-xl border border-indigo-200 bg-white p-4 shadow-xl">
        <Bell className="mt-0.5 shrink-0 text-indigo-600" size={18} />
        <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{toast.title}</p><p className="mt-1 text-xs text-slate-600">{toast.message}</p></div>
        <button onClick={() => setToast(null)} aria-label="Dismiss notification" className="h-fit text-slate-400"><X size={16} /></button>
      </div>}
    </>
  )
}
