import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { modules } from '../app/modules'
import { Modal } from '../components/ui/Modal'
import { Header } from './Header'
import { Navigation, Sidebar } from './Sidebar'
import { useDemoSession } from '../auth/DemoSession'
import { staffRoleOptions } from '../auth/staffRoleOptions'

export function AppShell() {
  const { session, logout } = useDemoSession()
  const RoleIcon = session ? staffRoleOptions[session.role].Icon : null
  const navigate = useNavigate()
  const [exitError, setExitError] = useState('')
  const [exiting, setExiting] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [menuLocation, setMenuLocation] = useState<string>()
  const { pathname, key } = useLocation()
  const menuOpen = menuLocation === key

  useEffect(() => setMenuLocation(undefined), [key])
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    const label = modules.find((entry) => entry.path === pathname)?.label ?? 'Sayfa bulunamadı'
    document.title = label + ' | SonLokma CRM'
    if (previousPath.current !== pathname) {
      previousPath.current = pathname
      main.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [pathname])

  useEffect(() => {
    // Keep this breakpoint aligned with the desktop navigation in app.css.
    const desktop = window.matchMedia('(min-width: 768px)')
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setMenuLocation(undefined)
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  function navigateFromMenu() {
    setMenuLocation(undefined)
  }

  async function signOut() {
    setExiting(true)
    setExitError('')
    try {
      await logout()
      navigate('/giris', { replace: true })
    } catch {
      setExitError('Çıkış yapılamadı. Yeniden deneyin.')
    } finally {
      setExiting(false)
    }
  }

  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Ana içeriğe geç</a>
    <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
    <div className="workspace">
      <Header menuOpen={menuOpen} onMenuOpen={() => setMenuLocation(key)} user={session && <div className="session-user">
        {RoleIcon && <RoleIcon size={23} aria-hidden="true" />}
        <span className="session-identity"><strong>{staffRoleOptions[session.role].label}</strong></span>
        <button type="button" className="button button-secondary" disabled={exiting} onClick={() => void signOut()}>Çıkış yap</button>
        {exitError && <p role="alert">{exitError}</p>}
      </div>} />
      <main id="main-content" ref={main} tabIndex={-1} className="content">
        <Outlet />
      </main>
    </div>
    <Modal title="SonLokma CRM" open={menuOpen} onClose={navigateFromMenu} className="mobile-menu">
      <Navigation onNavigate={navigateFromMenu} />
    </Modal>
  </div>
}
