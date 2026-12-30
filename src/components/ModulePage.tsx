import { Database } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { ChartCard } from './charts/ChartCard'
import type { ChartId } from './charts/chartDefinitions'
import { EmptyState, PageHeader } from './ui/Feedback'

export function EmptyPanel({ title, children }: { title: string; children?: ReactNode }) {
  const headingId = useId()
  return <section className="card workspace-panel" aria-labelledby={headingId}>
    <h2 id={headingId}>{title}</h2>
    {children ?? <EmptyState icon={Database} title="Bu ekran için ölçüm hazırlanmadı" />}
  </section>
}

export function ModulePage({ title, description, charts, children }: {
  title: string; description?: string; charts: readonly ChartId[]; children?: ReactNode
}) {
  return <>
    <PageHeader title={title} description={description} />
    <div className="bento-grid">
      {charts.map(id => <ChartCard key={id} id={id} state={{ kind: 'unavailable' }} />)}
      {children}
    </div>
  </>
}
