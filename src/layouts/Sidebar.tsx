import { ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { modules } from '../app/modules'
import { useDemoSession } from '../auth/DemoSession'
import { brandAssets } from '../data/brandAssets'

export function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { session } = useDemoSession()
  return <nav className="navigation" aria-label="Ana menü">
    {modules.filter(({ path }) => session?.allowedPaths.includes(path)).map(({ path, label, Icon }) => (
      <NavLink key={path} to={path} end aria-label={label} onClick={onNavigate}>
        <Icon size={20} aria-hidden="true" />
        <span>{label}</span>
      </NavLink>
    ))}
  </nav>
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'
  return <aside id="sidebar" className="sidebar" data-collapsed={collapsed}>
    <Link to="/" className="brand-link" aria-label="SonLokma — Genel Bakış">
      <img src={collapsed ? brandAssets.mascot : brandAssets.logo} alt="" />
    </Link>
    <Navigation />
    <button type="button" className="collapse-button" aria-expanded={!collapsed} aria-controls="sidebar"
      onClick={onToggle} aria-label={label} title={label}>
      {collapsed ? <ChevronsRight size={20} aria-hidden="true" /> : <ChevronsLeft size={20} aria-hidden="true" />}
      <span>{label}</span>
    </button>
  </aside>
}
