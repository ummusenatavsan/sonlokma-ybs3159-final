import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CampaignOverview } from '../../domain/marketing'
import type { SupportOverview } from '../../domain/support'
import { useDemoQuery } from '../students/useStudentsQuery'
import { ArrowUpRight, CalendarCheck2, HandHeart, Headphones, Percent, Repeat2, Timer, UserPlus, UsersRound, Wallet } from 'lucide-react'
import { useDemoSession } from '../../auth/DemoSession'
import { sourceMode } from '../../auth/sourceMode'
import { ChartCard } from '../../components/charts/ChartCard'
import { chartDefinitions } from '../../components/charts/chartDefinitions'
import { ErrorState, PageHeader, SkeletonLoader } from '../../components/ui/Feedback'
import { KPICard } from '../../components/ui/KPICard'
import { PeriodDates, PeriodSelector } from '../../components/ui/PeriodControls'
import { DetailDrawer } from '../../components/ui/Modal'
import { type Metric, type OverviewChart, type OverviewPayload, type OverviewPreset, type PlotRow } from '../../domain/overview'
import { formatMeasure, OverviewTable } from './OverviewPlot'
import { OverviewVisuals } from './OverviewVisuals'
import './overview.css'

const icons = { K01: Wallet, K02: Percent, K03: UsersRound, K04: UserPlus, K05: HandHeart, K06: CalendarCheck2,
  K07: Repeat2, K08: Headphones, K35: Headphones, K36: Headphones, K37: Timer, K38: Timer }
const dateLabel = (date: string) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric',
  timeZone: 'Europe/Istanbul' }).format(new Date(date + 'T12:00:00+03:00'))

function MetricChange({ metric, enabled, comparison }: { metric: Metric; enabled: boolean; comparison: boolean }) {
  if (!enabled) return null
  if (!comparison || metric.previous === null || metric.value === null) return <span className="kpi-comparison">Karşılaştırılabilir veri yok</span>
  const delta = metric.value - metric.previous
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
  const change = metric.unit === 'percent' ? sign + number.format(Math.abs(delta)) + ' yp' :
    metric.previous === 0 ? sign + formatMeasure(Math.abs(delta), metric.unit) :
      sign + '%' + number.format(Math.abs(delta / metric.previous * 100))
  return <span className="kpi-comparison" title={'Önceki değer ' + formatMeasure(metric.previous, metric.unit)}>{change} · önceki dönem</span>
}

export function OverviewPage() {
  const { session } = useDemoSession()
  const [preset, setPreset] = useState<OverviewPreset>('all')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [draft, setDraft] = useState({ from: '', to: '' })
  const [compare, setCompare] = useState(false)
  const [category, setCategory] = useState<string | null>(null)
  const [scale, setScale] = useState<'month' | 'week' | 'day'>('month')
  const [retry, setRetry] = useState(0)
  const [query, setQuery] = useState<{ key: string; data?: OverviewPayload; error?: string }>()
  const [detail, setDetail] = useState<string | null>(null)
  const [point, setPoint] = useState<PlotRow | null>(null)
  const [detailPoint, setDetailPoint] = useState<PlotRow | null>(null)

  const params = new URLSearchParams({ preset, compare: compare ? '1' : '0', scale })
  if (preset === 'custom') { params.set('from', custom.from); params.set('to', custom.to) }
  if (category) params.set('category', category)
  const key = params.toString() + '#' + retry
  const search = params.toString()
  const active = query?.key === key ? query : undefined
  const data = active?.data
  const role = session?.role
  const demo=useDemoQuery<{selected:string;recommended:string;packages:{id:string;name:string}[]}>(sourceMode==='demo'&&role==='ADMIN'?'/api/demo/packages':null,2500).result?.data
  const label=(id:string)=>demo?.packages.find(p=>p.id===id)?.name??'Bekleniyor'
  const fixedMarketing=sourceMode==='supabase'&&role==='MARKETING'
  const marketingQuery = useDemoQuery<CampaignOverview>(role==='MARKETING'&&!session?.sunum?'/api/demo/marketing/overview?'+search:null)
  const historicMarketing=useDemoQuery<CampaignOverview>(fixedMarketing&&session?.sunum?'/api/demo/marketing/overview?preset=all':null)
  const websiteActivity=useDemoQuery<{month:{from:string;to:string;bookings:number|null;delivered:number|null}|null}>(
    fixedMarketing&&session?.sunum?'/api/demo/overview/web-month':null,45000)
  const websiteMonth=websiteActivity.result?.data?.month
  const marketing = marketingQuery.result?.data?.summary
  const supportQuery = useDemoQuery<SupportOverview>(role==='SUPPORT'?'/api/demo/support/overview?'+search:null)
  const support = supportQuery.result?.data

  useEffect(() => {
    if (!role) return
    const controller = new AbortController()
    fetch('/api/demo/overview?' + search, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 401 ? 'Oturum sona erdi. Yeniden giriş yapın.' :
          response.status === 403 ? 'Genel Bakış erişimi reddedildi.' : (await response.json()).error ?? 'Veriler alınamadı.')
        return await response.json() as OverviewPayload
      })
      .then(result => { if (!controller.signal.aborted) setQuery({ key, data: result }) })
      .catch(error => { if (!controller.signal.aborted) setQuery({ key, error: error.message || 'Veriler alınamadı.' }) })
    return () => controller.abort()
  }, [role, key, search])

  function selectRange() {
    setCustom(draft)
    setPreset('custom')
    setPoint(null)
  }

  function pick(row: PlotRow, chart: OverviewChart) {
    if (chart.id === 'G03' && row.key) setCategory(current => current === row.key ? null : row.key ?? null)
    if (['G04', 'G05', 'G20'].includes(chart.id)) {
      setDetailPoint(row)
      setDetail(chart.id)
    }
    if (row.from && row.to) setPoint(current => current?.key === row.key ? null : row)
  }

  function drill() {
    if (!point?.from || !point.to) return
    const picked = { from: point.from, to: point.to }
    setDraft(picked)
    setCustom(picked)
    setPreset('custom')
    setScale(scale === 'month' ? 'week' : 'day')
    setPoint(null)
  }

  const selectedChart = data?.charts.find(chart => chart.id === detail)
  const selectedMetric = data?.metrics.find(metric => metric.id === detail)
  const period = data && dateLabel(data.range.from) + ' – ' + dateLabel(data.range.to)
  const chartContext = data && <p className="supporting-text">{period}{data.category ? ' · ' + data.category : ''}</p>
  const draw = (chart: OverviewChart, interactive: boolean) =>
    <OverviewVisuals chart={chart} key={chart.id + search} selection={chart.id === 'G03' ? category : undefined}
      onSelect={interactive&&!fixedMarketing ? row => pick(row, chart) : undefined} />

  return <div className="overview-page" data-role={role}>
    {demo&&<section className="card" style={{padding:16}}><strong>Yerel demo · </strong>
      <a href="/sonlokma-web-main/firsatlar.html">Web seçimi</a> — {label(demo.selected)} · Paket Asistanı — {label(demo.recommended)}
    </section>}
    <PageHeader title="Genel Bakış" description={data?.scope} actions={fixedMarketing?undefined:<div className="overview-controls">
      <PeriodSelector value={preset === 'custom' || draft.from || draft.to ? 'custom' : preset}
        onChange={value => {
          setPoint(null)
          if (value === 'custom') setDraft({ from: data?.range.from ?? '2026-01-01', to: data?.range.to ?? '2026-12-24' })
          else { setPreset(value); setDraft({ from: '', to: '' }); setScale('month') }
        }} />
      <label className="compare-toggle"><input type="checkbox" role="switch" checked={compare}
        onChange={event => setCompare(event.target.checked)} /><span className="switch-track" aria-hidden="true" /> Önceki dönem</label>
      {(preset !== 'all' || compare || category || draft.from || draft.to) && <button className="text-action" type="button"
        onClick={() => { setPreset('all'); setCustom({ from: '', to: '' }); setDraft({ from: '', to: '' }); setCompare(false); setCategory(null); setPoint(null); setScale('month') }}>Filtreleri temizle</button>}
    </div>} />
      {(draft.from || draft.to || preset === 'custom') && <PeriodDates draft={draft} onChange={setDraft}
      onApply={selectRange} min={data?.coverageStart} />}
    <div className="overview-range" aria-live="polite">
      {period && <span>{period}</span>}
      {data?.range.partial && <span>{data.source==='connected'||data.source==='presentation'?'· Veritabanı gözlem kesimine kadar':'· Son gün 12.00’ye kadar'}</span>}
      {data?.comparison && <span>· Önceki {dateLabel(data.comparison.from)} – {dateLabel(data.comparison.to)}</span>}
      {category && <button className="filter-chip" type="button" onClick={() => setCategory(null)}>{category} <span aria-hidden="true">×</span><span className="sr-only"> filtresini kaldır</span></button>}
      {point?.from && <button className="text-action" onClick={drill} type="button">{point.label} ayrıntısına in</button>}
    </div>
    {!active && <SkeletonLoader label="Genel Bakış yükleniyor" />}
    {active?.error && <ErrorState message={active.error} onRetry={() => setRetry(value => value + 1)} />}
    {fixedMarketing&&session?.sunum&&<section className="card overview-support-pulse" aria-label="Tarihsel kampanya özeti">
      <h2>Tarihsel kampanyalar</h2>
      {!historicMarketing.result&&<p role="status">Kampanyalar yükleniyor.</p>}
      {historicMarketing.result?.error&&<ErrorState message={historicMarketing.result.error} onRetry={historicMarketing.retry}/>}
      {historicMarketing.result?.data&&<p><strong>{historicMarketing.result.data.rows.length}</strong> atanmış kampanya ·
        Dönüşümü ölçülebilen <strong>{historicMarketing.result.data.rows.filter(row=>row.rate!==null).length||'Ölçüm yok'}</strong></p>}
      {historicMarketing.result?.data?.performanceUnavailable&&<p role="status">Kampanya performansı Supabase üzerinden alınamadı.</p>}
      <Link className="text-action" to="/pazarlama">Kampanyaları incele</Link>
    </section>}
    {websiteActivity.result?.error&&<ErrorState message={websiteActivity.result.error} onRetry={websiteActivity.retry}/>}
    {websiteMonth&&<section className="card overview-support-pulse" aria-label="Web prototipi özeti">
      <h2>Web prototipi · Son tamamlanan ay</h2>
      <p>{dateLabel(websiteMonth.from)} – {dateLabel(websiteMonth.to)} · Standart rezervasyonlar</p>
      <p>Rezervasyon <strong>{websiteMonth.bookings??'Ölçüm yok'}</strong> · Teslim <strong>{websiteMonth.delivered??'Ölçüm yok'}</strong></p>
    </section>}
    {data && <>
      <section aria-label="Temel göstergeler" className="bento-grid kpi-grid">
        {data.metrics.map(metric => <KPICard key={metric.id} label={metric.label}
          icon={icons[metric.id as keyof typeof icons] ?? CalendarCheck2} emphasis={['K01','K03','K08'].includes(metric.id) && metric.id === data.metrics[0]?.id}
          value={metric.value === null ? <span aria-label="Ölçüm için veri yok">—</span> : formatMeasure(metric.value, metric.unit)}
          action={<button type="button" className="overview-kpi-details" onClick={() => { setDetailPoint(null); setDetail(metric.id) }}
            aria-label={metric.label + ' detaylarını gör'}><ArrowUpRight size={16} aria-hidden="true" /></button>}
          tone={metric.id === 'K38' && (metric.value ?? 0) > 0 ? 'warning' : undefined}
          footer={<div className="overview-kpi-foot">
            <MetricChange metric={metric} enabled={compare} comparison={Boolean(data.comparison)} />
            {metric.value === null && <span>Ölçüm için veri yok</span>}
          </div>} />)}
      </section>
      {role==='MARKETING'&&!session?.sunum&&<section className="card" aria-label="Pazarlama özeti">
        <h2>Pazarlama özeti</h2>
        {marketing?<p>İzinli hedef kitle <strong>{marketing.audience ?? 'Ölçüm yok'}</strong> · Kanıtlı teslim <strong>{marketing.deliveries ?? 'Ölçüm yok'}</strong> · Onaylı veya planlı <strong>{marketing.planned}</strong></p>:
          <p role="status">{marketingQuery.result?.error??'Pazarlama özeti yükleniyor'}</p>}
        <Link className="text-action" to="/pazarlama">Kampanyaları incele</Link>
      </section>}
      {role==='SUPPORT'&&<section className="card overview-support-pulse" aria-label="İlk yanıt takibi">
        <h2>İlk yanıt takibi</h2>
        {support?<p>Hedefi yaklaşan <strong>{support.approaching}</strong> · Süresi aşılmış açık <strong>{support.overdue}</strong></p>:
          <p role="status">{supportQuery.result?.error??'Destek kuyruğu yükleniyor'}</p>}
        <Link className="text-action" to="/musteri-hizmetleri?kuyruk=1">Yetkili kuyruğu aç</Link>
      </section>}
      <div className="bento-grid overview-charts">
        {data.charts.map(chart => <ChartCard key={chart.id} id={chart.id} detailsOnly details={{ open: () => { setDetailPoint(null); setDetail(chart.id) } }}
          state={chart.state === 'ready' ? {
            kind: 'ready',
            plot: <>{draw(chart, true)}{chart.partial && <p className="supporting-text">Tarihsel olay kanıtı kısmi.</p>}</>,
            table: <OverviewTable rows={chart.rows} series={chart.series} money={chart.id === 'G01'} name={chartDefinitions[chart.id].title} />,
            expandedPlot: draw(chart, false), context: <>{chartContext}{chart.note && <p className="supporting-text">{chart.note}</p>}</>,
          } : { kind: chart.state, message: chart.state === 'unavailable' ? 'Ölçüm için veri yok.' : undefined }} />)}
      </div>
    </>}
    <DetailDrawer title={selectedChart ? chartDefinitions[selectedChart.id].title : selectedMetric?.label ?? 'Detay'}
      open={Boolean(selectedChart || selectedMetric)} onClose={() => setDetail(null)}>
      {chartContext}
      {selectedMetric && <>
        <p className="kpi-value">{formatMeasure(selectedMetric.value, selectedMetric.unit)}</p>
        <MetricChange metric={selectedMetric} enabled={compare} comparison={Boolean(data?.comparison)} />
        {selectedMetric.note && <p>{selectedMetric.note}</p>}
        {selectedMetric.detail && <OverviewTable rows={selectedMetric.detail} series={['Değer']} money={selectedMetric.unit === 'money'} name={selectedMetric.label} />}
      </>}
      {selectedChart && <>
        {selectedChart.note && <p>{selectedChart.note}</p>}
        {detailPoint && <p className="viz-detail-focus"><strong>{detailPoint.label}</strong><span>{formatMeasure(detailPoint.values[0], 'number')} · {selectedChart.series[0]}</span></p>}
        {draw(selectedChart, false)}
        <OverviewTable rows={selectedChart.rows} series={selectedChart.series} money={selectedChart.id === 'G01'} name={chartDefinitions[selectedChart.id].title} />
        {selectedChart.detail && <><h3>Alt kırılım</h3>
          <OverviewTable rows={selectedChart.detail} series={selectedChart.series} name="Alt kırılım" /></>}
      </>}
    </DetailDrawer>
  </div>
}
