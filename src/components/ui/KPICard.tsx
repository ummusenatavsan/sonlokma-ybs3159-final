import type { LucideIcon } from 'lucide-react' 
import type { ReactNode } from 'react'

export function KPICard({ label, value, icon: Icon, emphasis = false, footer, action, tone }: {
  label: string; value?: ReactNode; icon: LucideIcon; emphasis?: boolean; footer?: ReactNode; action?: ReactNode; tone?: 'warning'
}) {
  return <div className="card kpi-card" data-emphasis={emphasis} data-tone={tone}>
    <div className="kpi-heading">
      <p>{label}</p>
      <span className="kpi-heading-actions"><span className="kpi-icon"><Icon size={17} aria-hidden="true" /></span>{action}</span>
    </div>
    <div className="kpi-value">{value ?? <span><span aria-hidden="true">—</span><span className="sr-only">Veri yok</span></span>}</div>
    {footer}
  </div>
}
