import type { ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CircleCheck, CircleMinus, Inbox, Info, type LucideIcon } from 'lucide-react'

export function PageHeader({ title, description, actions }: {
  title: string; description?: string; actions?: ReactNode
}) {
  return <header className="page-header">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>
}

export function EmptyState({ title, icon: Icon = Inbox, children }: {
  title: string; icon?: LucideIcon; children?: ReactNode
}) {
  return <div className="empty-state">
    <span className="empty-icon"><Icon size={20} aria-hidden="true" /></span>
    <p>{title}</p>
    {children}
  </div>
}

export function SkeletonLoader({ label = 'Yükleniyor' }: { label?: string }) {
  return <div className="skeleton" role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true"><span /><span /><span /></div>
  </div>
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="feedback">
    <p role="alert"><AlertCircle size={18} aria-hidden="true" />{message}</p>
    {onRetry && <button type="button" className="button button-secondary" onClick={onRetry}>Tekrar dene</button>}
  </div>
}

const statusIcons = {
  neutral: CircleMinus, success: CircleCheck, warning: AlertTriangle, error: AlertCircle, info: Info,
}

export function StatusIndicator({ label, tone = 'neutral' }: {
  label: string; tone?: keyof typeof statusIcons
}) {
  const Icon = statusIcons[tone]
  return <span className={'status status--' + tone}><Icon size={14} aria-hidden="true" />{label}</span>
}

export function BadgeImage({ src, name, size = 'card' }: {
  src: string; name: string; size?: 'table' | 'card' | 'profile'
}) {
  return <img className="badge-image" data-size={size} src={src} alt={name} loading="lazy" />
}

export function ProgressIndicator({ label, value, total }: { label: string; value: number; total: number }) {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) {
    return <p className="supporting-text">{label} · Veri yok</p>
  }
  const bounded = Math.min(total, Math.max(0, value))
  return <label className="progress-indicator">
    <span>{label} <strong>{bounded} / {total}</strong></span>
    <progress value={bounded} max={total} />
  </label>
}
