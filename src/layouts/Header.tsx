import { Menu } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brandAssets } from '../data/brandAssets'

export function Header({ menuOpen, onMenuOpen, actions, user }: {
  menuOpen: boolean; onMenuOpen: () => void; actions?: ReactNode; user?: ReactNode
}) {
  return <header className="topbar">
    <button type="button" className="icon-button mobile-menu-button" aria-label="Menüyü aç"
      aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onMenuOpen}>
      <Menu size={22} aria-hidden="true" />
    </button>
    <Link to="/" aria-label="SonLokma — Genel Bakış" className="mobile-brand">
      <img src={brandAssets.logo} alt="" />
    </Link>
    <span className="workspace-name">SonLokma <strong>CRM</strong></span>
    {(actions || user) && <div className="topbar-actions">{actions}{user}</div>}
  </header>
}
