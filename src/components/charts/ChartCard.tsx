import { useId, useState, type ReactNode } from 'react'
import { ArrowUpRight, ChartNoAxesCombined, Maximize2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, SkeletonLoader } from '../ui/Feedback'
import { ChartFocusDialog } from '../ui/Modal'
import { chartDefinitions, type ChartId } from './chartDefinitions'

type ChartState =
  | { kind: 'unavailable' | 'empty'; message?: string }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; retry?: () => void }
  | { kind: 'ready'; plot: ReactNode; table: ReactNode; expandedPlot?: ReactNode; context?: ReactNode }

type Details = { to: string } | { open: () => void }

export function ChartCard({ id, state, details, detailsOnly = false, title=chartDefinitions[id].title, unit=chartDefinitions[id].unit }: {
  id: ChartId; state: ChartState; details?: Details; detailsOnly?: boolean; title?:string; unit?:string
}) {
  const { span } = chartDefinitions[id]
  const headingId = useId()
  const [expanded, setExpanded] = useState(false)
  const ready = state.kind === 'ready' ? state : null
  const detailsLabel = <><span>Detayları Gör</span><ArrowUpRight size={15} aria-hidden="true" /></>

  return <section className="card chart-card" data-span={span} data-chart-id={id} aria-labelledby={headingId}>
    <header className="chart-header">
      <div><h2 id={headingId}>{title}</h2><p>{unit}</p></div>
      {ready && detailsOnly && details && 'open' in details &&
        <button className="chart-detail-trigger" type="button" onClick={details.open}
          aria-label={title + ' detaylarını gör'}>{detailsLabel}</button>}
      {ready && !detailsOnly && <button className="icon-button" type="button" onClick={() => setExpanded(true)}
        aria-label={title + ' grafiğini büyüt'}><Maximize2 size={18} aria-hidden="true" /></button>}
    </header>
    <div className="chart-body">
      {state.kind === 'loading' && <SkeletonLoader label={title + ' yükleniyor'} />}
      {state.kind === 'error' && <ErrorState message={state.message} onRetry={state.retry} />}
      {(state.kind === 'empty' || state.kind === 'unavailable') &&
        <div className="chart-empty"><EmptyState icon={ChartNoAxesCombined}
          title={state.message ?? (state.kind === 'empty' ? 'Bu filtrelerle kayıt yok' : 'Ölçüm için yeterli veri yok')} /></div>}
      {ready?.plot}
    </div>
    {ready && !detailsOnly && <div className="chart-tools">
      <details><summary>Veri tablosu</summary>{ready.table}</details>
      {details && ('to' in details
        ? <Link className="text-action" to={details.to}>{detailsLabel}</Link>
        : <button className="text-action" type="button" onClick={details.open}>{detailsLabel}</button>)}
    </div>}
    {ready && !detailsOnly && <ChartFocusDialog title={title} open={expanded} onClose={() => setExpanded(false)}>
      <p className="supporting-text">{unit}</p>
      {ready.context}
      {expanded && <>{ready.expandedPlot ?? ready.plot}{ready.table}</>}
    </ChartFocusDialog>}
  </section>
}
