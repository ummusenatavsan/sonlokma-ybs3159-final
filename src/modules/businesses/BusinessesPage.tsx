import { useState } from 'react'
import { ArrowUpRight, List, Store } from 'lucide-react'
import { useDemoSession } from '../../auth/DemoSession'
import { ChartCard } from '../../components/charts/ChartCard'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { ErrorState, PageHeader, SkeletonLoader } from '../../components/ui/Feedback'
import { PeriodDates, PeriodSelector, type DateDraft } from '../../components/ui/PeriodControls'
import { businessBadgeNames, type BusinessBadge, type BusinessOverview } from '../../domain/businesses'
import type { OverviewPreset } from '../../domain/overview'
import { useDemoQuery } from '../students/useStudentsQuery'
import { BusinessBadgeMark, BusinessBubble, businessDate, measure, OperationsGrid } from './BusinessCharts'
import { BusinessDirectory, BusinessDrawer, BusinessTable } from './BusinessDetails'
import './businesses.css'

export function BusinessesPage() {
  const { session } = useDemoSession()
  const admin = session?.role === 'ADMIN'
  const [preset,setPreset] = useState<OverviewPreset>('all')
  const [period,setPeriod] = useState<DateDraft>()
  const [draft,setDraft] = useState<DateDraft>()
  const [category,setCategory] = useState('')
  const [badge,setBadge] = useState<BusinessBadge>()
  const [selected,setSelected] = useState<string>()
  const [profile,setProfile] = useState<string|null>(null)
  const [details,setDetails] = useState<'bubble'|'operations'>()
  const [directory,setDirectory] = useState(false)
  const [revision,setRevision] = useState(0)
  const params = new URLSearchParams({ preset,compare:'0',rev:String(revision) })
  if (preset === 'custom' && period) { params.set('from',period.from); params.set('to',period.to) }
  if (category) params.set('category',category)
  if (badge) params.set('badge',badge)
  const query = params.toString()
  const { result,retry } = useDemoQuery<BusinessOverview>(session ? '/api/demo/businesses/overview?' + query : null)
  const data = result?.data
  const focused = data?.rows.find(row => row.id === selected)
  const scope = data && businessDate(data.from) + ' – ' + businessDate(data.to) + (data.partial ? ' · 12.00 kesimi' : '')
  const select = (id: string) => setSelected(current => current === id ? undefined : id)

  return <div className="business-page" data-role={session?.role}>
    <PageHeader title="İşletmeler" description={data?.scope} actions={<div className="overview-controls">
      <PeriodSelector value={draft ? 'custom' : preset} onChange={value => {
        setSelected(undefined)
        if (value === 'custom') setDraft({ from:data?.from ?? '2026-01-01',to:data?.to ?? '2026-12-24' })
        else { setDraft(undefined); setPreset(value) }
      }} />
      <button className="button" type="button" onClick={() => setDirectory(true)}><List size={17} aria-hidden="true" /> İşletmeleri Gör</button>
    </div>} />
    {draft && <PeriodDates draft={draft} onChange={setDraft} onApply={() => { setPeriod(draft); setPreset('custom'); setSelected(undefined) }} />}
    <div className="biz-scope" aria-live="polite">
      {scope && <span>{scope}</span>}
      <label>Kategori <select value={category} onChange={e => { setCategory(e.target.value); setSelected(undefined) }}>
        <option value="">Tümü</option>{data?.categories.map(item => <option key={item}>{item}</option>)}
      </select></label>
      {badge && <strong>{businessBadgeNames[badge]}</strong>}
      {(badge || category || preset !== 'all' || draft || selected) && <button type="button" className="text-action"
        onClick={() => { setSelected(undefined); setBadge(undefined); setCategory(''); setPreset('all'); setDraft(undefined) }}>Filtreleri temizle</button>}
    </div>
    {!result && <SkeletonLoader label="İşletme analitiği yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {data && <>
      <section className="biz-kpis" aria-label="İşletme göstergeleri">{data.metrics.map((metric,index) =>
        <article className="card biz-kpi" key={metric.label} data-lead={index===0} data-unit={metric.unit}>
          <span>{metric.label}</span><strong>{measure(metric.value,metric.unit)}</strong>
        </article>)}</section>
      <div className="bento-grid biz-dashboard">
        <ChartCard id="G08" detailsOnly details={{ open:() => setDetails('bubble') }}
          state={{ kind:'ready', table:null, plot:<>
            <BusinessBubble rows={data.rows} cash={admin} selected={selected} onSelect={select} />
            {focused && <button className="button button-secondary biz-profile-trigger" type="button" onClick={() => setProfile(focused.id)}>
              <Store size={16} aria-hidden="true" /> {focused.code ?? focused.name} · İşletme 360° <ArrowUpRight size={14} aria-hidden="true" />
            </button>}
          </> }} />
        <section className="card biz-badges" aria-label="İşletme rozetleri">
          <div><h2>İşletme rozetleri</h2><p className="supporting-text">Gözlem kesiti</p></div>
          {data.badges.map(item => <button type="button" className="biz-badge-option" key={item.badge} data-badge={item.badge}
            aria-pressed={badge === item.badge} onClick={() => { setBadge(current => current === item.badge ? undefined : item.badge); setSelected(undefined) }}>
            <BusinessBadgeMark code={item.badge} size="card" /><span>{businessBadgeNames[item.badge]}</span><strong>{measure(item.count)}</strong>
          </button>)}
        </section>
        <ChartCard id="G22" detailsOnly details={{ open:() => setDetails('operations') }}
          state={{ kind:'ready', table:null, plot:<OperationsGrid rows={data.rows} selected={selected} onSelect={select} /> }} />
      </div>
    </>}
    <ChartFocusDialog title={details === 'operations' ? 'Operasyon karşılaştırması' : 'İşletme performans matrisi'}
      open={Boolean(details)} onClose={() => setDetails(undefined)}>
      <p className="supporting-text">{scope}{category ? ' · ' + category : ''}{badge ? ' · ' + businessBadgeNames[badge] : ''}</p>
      {details === 'bubble' && data && <>
        <BusinessBubble rows={data.rows} cash={admin} selected={selected} onSelect={select} />
        <p className="supporting-text">Balon alanı {data.bubbleUnit.toLocaleLowerCase('tr')} ile orantılıdır. Sonuçlanan rezervasyonu olmayan işletmeler N/A satırındadır.</p>
        <BusinessTable rows={data.rows} onProfile={setProfile} />
      </>}
      {details === 'operations' && data && <>
        <OperationsGrid rows={data.rows} selected={selected} onSelect={select} />
        <p className="supporting-text">Oran görünümünde her durumun paydası ilgili işletmenin seçili dönemdeki rezervasyon toplamıdır. Gelmedi sonucu işletme kusuru sayılmaz.</p>
        {focused && <button className="button button-secondary" type="button" onClick={() => setProfile(focused.id)}>Seçili işletmenin profili</button>}
      </>}
    </ChartFocusDialog>
    <BusinessDirectory key={query} open={directory} query={query} admin={admin} categories={data?.categories ?? []}
      revision={revision} onClose={() => setDirectory(false)} onProfile={setProfile} />
    <BusinessDrawer id={profile} query={query} onClose={() => setProfile(null)} onSaved={() => setRevision(value => value+1)} />
  </div>
}
