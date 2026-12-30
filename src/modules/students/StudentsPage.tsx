import { useState } from 'react'
import { Download, List, UsersRound } from 'lucide-react'
import { useDemoSession } from '../../auth/DemoSession'
import { ChartCard } from '../../components/charts/ChartCard'
import { chartDefinitions } from '../../components/charts/chartDefinitions'
import { ErrorState, PageHeader, SkeletonLoader } from '../../components/ui/Feedback'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { PeriodDates, PeriodSelector, type DateDraft } from '../../components/ui/PeriodControls'
import type { OverviewPreset } from '../../domain/overview'
import { badges, lifeLabels, type Badge, type Life, type StudentGroup, type StudentOverview } from '../../domain/students'
import { LifeChart, PreferenceChart, StudentBadgeChart } from './StudentCharts'
import { StudentDirectory, StudentProfileDrawer } from './StudentDetails'
import { useStudentsQuery } from './useStudentsQuery'
import './students.css'

type Graph = 'G06' | 'G07' | 'G21'
type Filters = { badge?: Badge; life?: Life; category?: string }
const format = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
const date = (day: string) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric',
  timeZone: 'Europe/Istanbul' }).format(new Date(day + 'T12:00:00+03:00'))

export function StudentsPage() {
  const { session } = useDemoSession()
  const support = session?.role === 'SUPPORT'
  const directoryAllowed = session?.role === 'ADMIN' || support
  const [preset, setPreset] = useState<OverviewPreset>('all')
  const [draft, setDraft] = useState<DateDraft>()
  const [period, setPeriod] = useState<DateDraft>()
  const [filters, setFilters] = useState<Filters>({})
  const [graph, setGraph] = useState<Graph>()
  const [eligibility, setEligibility] = useState(false)
  const [directory, setDirectory] = useState(false)
  const [student, setStudent] = useState<string | null>(null)
  const [directoryRevision, setDirectoryRevision] = useState(0)
  const [saved, setSaved] = useState(false)
  const [exportStatus, setExportStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  const dateParams = new URLSearchParams({ preset, compare: '0' })
  if (preset === 'custom' && period) { dateParams.set('from', period.from); dateParams.set('to', period.to) }
  const params = new URLSearchParams(dateParams)
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value)
  const query = params.toString()
  const { result, retry } = useStudentsQuery<StudentOverview>(session ? '/api/demo/students/overview?' + query : null,
    session?.sunum&&session.role==='ADMIN'?45000:undefined)
  const data = result?.data
  const active = Object.values(filters).some(Boolean)
  const threshold = data?.metrics.find(metric => metric.key === 'K42')
  const prerequisites = data?.metrics.find(metric => metric.key === 'K41')
  const filterNames = [badges.find(badge => badge.id === filters.badge)?.label, filters.life && lifeLabels[filters.life], filters.category]
    .filter(Boolean).join(' · ')
  const chartKeys: Graph[] = support ? ['G06'] : ['G06', 'G21', 'G07']
  const periodLabel = data ? date(data.start) + ' – ' + date(data.end) +
    (data.partial ? (session?.sunum?' · Gözlem anına kadar':' · 12.00 kesimi') : '') : undefined
  const scopeLabel = [periodLabel, filterNames].filter(Boolean).join(' · ')
  const selectBadge = (badge: Badge) => setFilters(current => ({ ...current, badge: current.badge === badge ? undefined : badge }))
  const selectLife = (life: Life) => setFilters(current => ({ ...current, life: current.life === life ? undefined : life }))
  const selectCell = (life: Life, category: string) => {
    setFilters(current => ({ ...current, life, category }))
    setGraph('G07')
  }
  const plots = data && {
    G06: <StudentBadgeChart rows={data.badges} selected={filters.badge} onSelect={selectBadge} />,
    G21: <LifeChart rows={data.lifecycle} selected={filters.life} onSelect={selectLife} />,
    G07: <PreferenceChart matrix={data.matrix} life={filters.life} category={filters.category} onSelect={selectCell} />,
  }

  async function exportSummary() {
    setExporting(true)
    setExportStatus('')
    try {
      const response = await fetch('/api/demo/students/export?' + query, { cache: 'no-store' })
      if (!response.ok) throw new Error('Öğrenci özeti indirilemedi.')
      const url = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'sonlokma-ogrenci-ozeti.csv'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setExportStatus('Öğrenci özeti indirildi.')
    } catch {
      setExportStatus('Öğrenci özeti indirilemedi.')
    } finally {
      setExporting(false)
    }
  }

  return <div className="students-page" data-support={support}>
    <PageHeader title="Öğrenciler" description={data?.scope} actions={<div className="overview-controls">
      <PeriodSelector value={draft ? 'custom' : preset} onChange={value => {
        if (value === 'custom') setDraft({ from: data?.start ?? '2026-01-01', to: data?.end ?? '2026-12-24' })
        else { setDraft(undefined); setPreset(value) }
      }} />
      {directoryAllowed && <button type="button" className="button" onClick={() => setDirectory(true)}>
        <List size={17} aria-hidden="true" /> Öğrenci Listesini Gör</button>}
      {!support && session && <button type="button" className="button button-secondary" disabled={exporting || !data}
        onClick={() => void exportSummary()}><Download size={16} aria-hidden="true" /> Özeti indir</button>}
    </div>} />
    {draft && <PeriodDates draft={draft} onChange={setDraft} onApply={() => { setPeriod(draft); setPreset('custom') }} />}
    <div className="student-range" aria-live="polite">
      {periodLabel && <span>{periodLabel}</span>}
      {filterNames && <strong>{filterNames}</strong>}
      {(active || preset !== 'all' || draft) && <button type="button" className="text-action"
        onClick={() => { setFilters({}); setPreset('all'); setDraft(undefined) }}>Filtreleri temizle</button>}
      {exportStatus && <span>{exportStatus}</span>}
      {saved && <span>Profil değişikliği kaydedildi.</span>}
    </div>
    {!result && <SkeletonLoader label="Öğrenci analitiği yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {data && <>
      <section className="bento-grid student-metrics" aria-label="Öğrenci göstergeleri">
        {data.metrics.filter(metric => metric.key !== 'K42').map(metric => <article key={metric.key} className="card student-metric" data-metric={metric.key}>
          <div><h2>{metric.key === 'K39' && session?.role === 'MARKETING' ? 'İletişim izni olan öğrenciler' :
            metric.key === 'K41' ? 'Askıda paket ön koşulları' : metric.label}</h2><p>{metric.period ? 'Seçili dönem' : 'Kesim anı'}</p></div>
          <strong>{metric.value === null ? <span aria-label="Ölçüm için veri yok">—</span> :
            (metric.percent ? '%' : '') + format.format(metric.value)}</strong>
          {metric.key === 'K41' && threshold && <button className="text-action student-eligibility" type="button"
            onClick={() => setEligibility(true)}>Ön koşul detayları</button>}
        </article>)}
      </section>
      <div className="bento-grid student-charts">
        {chartKeys.map(id => <ChartCard key={id} id={id} detailsOnly details={{ open: () => setGraph(id) }}
          state={{ kind: 'ready', plot: plots?.[id], table: null }} />)}
        {support && <section className="card student-queue" aria-label="Yetkili kuyruk">
          <UsersRound size={23} aria-hidden="true" /><h2>Yetkili öğrenci kayıtları</h2>
          <p>Vaka bağlantılı profiller ve rezervasyonlar.</p>
        </section>}
      </div>
    </>}
    <ChartFocusDialog title="Askıda paket ön koşulları" open={eligibility} onClose={() => setEligibility(false)}>
      {scopeLabel && <p className="supporting-text">{scopeLabel}</p>}
      <dl className="student-facts">
        <div><dt>Rozet eşiğini karşılayan</dt><dd>{threshold?.value ?? '—'}</dd></div>
        <div><dt>Rozet eşiği ve doğrulamayı karşılayan</dt><dd>{prerequisites?.value ?? '—'}</dd></div>
      </dl>
      <p className="supporting-text">Bu ölçüm tahsis veya paket müsaitliği sonucu içermez.</p>
    </ChartFocusDialog>
    <ChartFocusDialog title={graph ? chartDefinitions[graph].title : 'Öğrenci analizi'} open={Boolean(graph)}
      onClose={() => setGraph(undefined)}>
      {scopeLabel && <p className="supporting-text">{scopeLabel}</p>}
      {graph === 'G06' && <p>Rozetler, kesime kadar teslim edilmiş standart ve askıda fiziksel paketlerden hesaplanır.</p>}
      {graph === 'G21' && <p>Son ücretli teslime göre kesim anı. 45–59 günlük risk aralığı analiz varsayımıdır.</p>}
      {graph === 'G07' && <p>Yaşam döngüsü kesim anında belirlenir. Hücreler seçili dönemde teslim edilmiş ücretli fiziksel paket adedidir.</p>}
      {!data && !result && <SkeletonLoader label="Kırılım yükleniyor" />}
      {result?.error && <ErrorState message={result.error} onRetry={retry} />}
      {graph && data && plots?.[graph]}
      {data && (graph === 'G06' || graph === 'G21') && <GroupTable groups={graph === 'G06' ? data.badges : data.lifecycle} />}
      {directoryAllowed && <button className="button" type="button"
        onClick={() => { setGraph(undefined); setDirectory(true) }}>Bu kapsamdaki öğrencileri gör</button>}
    </ChartFocusDialog>
    {directoryAllowed && <StudentDirectory key={query} open={directory} query={query} scopeLabel={scopeLabel} support={support} revision={directoryRevision}
      onClose={() => setDirectory(false)} onProfile={setStudent} />}
    {directoryAllowed && <StudentProfileDrawer id={student} dateQuery={dateParams.toString()} onClose={() => setStudent(null)} onSaved={() => { setDirectoryRevision(value => value + 1); setSaved(true) }} />}
  </div>
}

function GroupTable({ groups }: { groups: StudentGroup[] }) {
  const total = groups.reduce((sum, row) => sum + row.count, 0)
  return <table className="student-table">
    <caption className="sr-only">Öğrenci dağılımı veri tablosu</caption>
    <thead><tr><th scope="col">Grup</th><th scope="col">Öğrenci</th><th scope="col">Pay</th></tr></thead>
    <tbody>{groups.map(row => <tr key={row.key}><th scope="row">{row.name}</th><td>{format.format(row.count)}</td>
      <td>{total ? '%' + format.format(row.count / total * 100) : '—'}</td></tr>)}</tbody>
  </table>
}
