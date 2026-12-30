import { sourceMode } from './sourceMode'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { matchPath, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { modules } from '../app/modules'
import type { StaffRole } from '../domain/staffRoles'

type Session = { name: string; role: StaffRole; allowedPaths: string[]; sunum?:boolean; overview: { metrics: string[]; charts: string[] } }
type Credentials = { email: string; password: string; role: StaffRole }

async function request(path: string, body?: object): Promise<Session | null> {
  const response = await fetch('/api/demo/' + path, body === undefined ? { cache: 'no-store' } : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const data = await response.json()
  if (path === 'session' && response.status === 401) return null
  if (!response.ok) throw new Error(data.error ?? 'Oturum işlemi başarısız oldu.')
  return data
}

const Context = createContext<{
  session: Session | null
  ready: boolean
  statusError: string
  login: (values: Credentials) => Promise<void>
  logout: () => Promise<void>
} | null>(null)

export function DemoSession({ children }: { children: ReactNode }) {
  const revision = useRef(0)
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(sourceMode === 'disabled')
  const [statusError, setStatusError] = useState('')
  const { pathname } = useLocation()

  useEffect(() => {
    if (sourceMode === 'disabled') return
    let active = true
    async function refresh() {
      const started = revision.current
      try {
        const current = await request('session')
        if (active && started === revision.current) {
          setSession(current)
          setStatusError('')
        }
      } catch {
        if (active && started === revision.current) {
          setSession(null)
          setStatusError('Veri kaynağına ulaşılamadı.')
        }
      } finally {
        if (active) setReady(true)
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [pathname])

  return <Context.Provider value={{
    session, ready, statusError,
    login: async values => { const result = await request('login', values); revision.current++; setSession(result); setStatusError('') },
    logout: async () => { await request('logout', {}); revision.current++; setSession(null) },
  }}>{children}</Context.Provider>
}

export function useDemoSession() {
  const state = useContext(Context)
  if (!state) throw new Error('DemoSession provider is required')
  return state
}

export function RequireSession() {
  const { ready, session } = useDemoSession()
  const { pathname } = useLocation()
  if (!ready) return <main className="session-status" role="status">Oturum kontrol ediliyor…</main>
  if (!session) return <Navigate to="/giris" replace state={{ from: pathname }} />
  const known = modules.find(module => matchPath({ path: module.path, end: true }, pathname))
  if ((known && !session.allowedPaths.includes(known.path)) || (matchPath({ path: '/_tasarim', end: true }, pathname) && session.role !== 'ADMIN')) {
    return <main className="session-status"><h1>Erişim reddedildi</h1><p>Bu modülü görüntüleme yetkiniz yok.</p><Link to="/">Genel Bakış’a dön</Link></main>
  }
  return <Outlet />
}
