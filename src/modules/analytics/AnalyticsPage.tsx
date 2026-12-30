import { useState } from 'react'
import { Link,useSearchParams } from 'react-router-dom'
import { Clock3,Layers3,Repeat2,ShieldAlert,UsersRound,Wallet } from 'lucide-react'
import { useDemoSession } from '../../auth/DemoSession'
import { ErrorState,PageHeader,SkeletonLoader } from '../../components/ui/Feedback'
import { KPICard } from '../../components/ui/KPICard'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { PeriodDates,PeriodSelector,type DateDraft } from '../../components/ui/PeriodControls'
import { useDemoQuery } from '../students/useStudentsQuery'
import { StudentProfileDrawer } from '../students/StudentDetails'
import { segments,type Analytics,type Cell } from '../../domain/analytics'
import type { OverviewPreset } from '../../domain/overview'
import { DecisionCenter,ForecastCenter,ServiceCenter } from './PredictionPanels'
import { ScenarioLab } from './DecisionLab'
import { OlapLab } from './OlapLab'
import { CohortGrid,Cube,Flow,Matrix,Retention,number,pct,tl } from './AnalyticsPlots'
import './analytics.css'

const icons=[UsersRound,Wallet,ShieldAlert,Clock3,Layers3,Repeat2]
const filterLabels:Record<string,string>={category:'İlk kategori',channel:'Edinim kanalı',business:'İlk işletme',month:'İlk teslim ayı',
  proof:'İlk teslim kampanya atfı',verified:'İlk teslim doğrulaması'}
type Drill={title:string;body:string;cell?:Cell}
export function AnalyticsPage(){
  const {session}=useDemoSession()
  const [url,setUrl]=useSearchParams()
  const support=session?.role==='SUPPORT'
  const views:Record<string,string>=support?{customer:'Hizmet analitiği',decision:'Karar Merkezi',scenario:'Senaryo Laboratuvarı',olap:'OLAP Analiz Merkezi'}:
    {customer:'Müşteri Zekâsı',performance:'Performans Analizi',forecast:'Tahmin Merkezi',decision:'Karar Merkezi',
      scenario:'Senaryo Laboratuvarı',olap:'OLAP Analiz Merkezi'}
  const requested=url.get('workspace')??'customer',workspace=Object.hasOwn(views,requested)?requested:'customer'
  return <div className="analytics-page">
    <PageHeader title="Analitik"/>
    <nav className="an-workspaces" aria-label="Analitik çalışma alanları">
      {Object.entries(views).map(([id,label])=><button type="button" className="button button-secondary"
        key={id} aria-pressed={id===workspace} onClick={()=>setUrl(id==='customer'?{}:{workspace:id})}>{label}</button>)}
    </nav>
    {workspace==='forecast'?<><ForecastCenter admin={session?.role==='ADMIN'}/>{session?.role==='ADMIN'&&<ServiceCenter/>}</>:
      workspace==='decision'?<DecisionCenter/>:workspace==='scenario'?<ScenarioLab key={url.toString()} initial={url.get('type')??''} target={url.get('target')??''}/>:
        workspace==='olap'?<OlapLab canExport={!support} canSortValue={session?.role!=='MARKETING'}/>:support?<ServiceCenter/>:<CustomerAnalytics performance={workspace==='performance'}/>}
  </div>
}
function CustomerAnalytics({performance}:{performance:boolean}){
  const [preset,setPreset]=useState<OverviewPreset>('all'),[draft,setDraft]=useState<DateDraft>(),[period,setPeriod]=useState<DateDraft>()
  const [cut,setCut]=useState(''),[cutDraft,setCutDraft]=useState(''),[segment,setSegment]=useState(''),[layer,setLayer]=useState('')
  const [filters,setFilters]=useState<Record<string,string>>({}),[counts,setCounts]=useState(false)
  const [selected,setSelected]=useState<string[]>([]),[group,setGroup]=useState('İlk paket kategorisi')
  const [drill,setDrill]=useState<Drill>(),[expanded,setExpanded]=useState<'matrix'|'cohorts'|'cube'|'segments'>()
  const [student,setStudent]=useState<string|null>(null),[page,setPage]=useState(1)
  const query=new URLSearchParams({preset})
  if(period&&preset==='custom'){query.set('from',period.from);query.set('to',period.to)}
  for(const [key,value] of Object.entries({...filters,segment,m:layer,cut}))if(value)query.set(key,value)
  const {result,retry}=useDemoQuery<Analytics>('/api/demo/analytics/overview?'+query)
  const data=result?.data
  const spotlight=data?.segments.find(row=>row.id===segment)??data?.segments.filter(row=>row.count!==null).sort((a,b)=>(b.count??0)-(a.count??0))[0]
  const memberQuery=new URLSearchParams(query)
  if(drill?.cell){memberQuery.set('r',String(drill.cell.r));memberQuery.set('f',String(drill.cell.f))
    if(drill.cell.m)memberQuery.set('m',String(drill.cell.m));memberQuery.set('page',String(page))}
  const members=useDemoQuery<{total:number;size:number;rows:{id:string;name:string;code:string}[]}>(
    data?.admin&&drill?.cell?.count?'/api/demo/analytics/rfm/members?'+memberQuery:null).result
  const pickCell=(row:Cell)=>{setPage(1);setDrill({title:'R'+row.r+' · F'+row.f+(row.m?' · M'+row.m:''),
    body:row.count===null?'Küçük hücre gizlendi.':row.count+' öğrenci'+(row.segment?' · '+segments[row.segment]:''),cell:row})}
  const compare=(month:string)=>setSelected(old=>old.includes(month)?old.filter(x=>x!==month):[...old.slice(-1),month])
  const line=data?.cohorts.filter(row=>selected.includes(row.month))??[]
  const options:Record<string,[string,string][]>=data?{
    category:data.options.categories.map(item=>[item,item]),channel:data.options.channels.map(item=>[item,item]),
    business:data.options.businesses.map(row=>[row.id,row.name]),
    proof:[['yes','Kanıtlı atıf'],['no','Kanıtlı atıf yok']],verified:[['yes','Olay anında doğrulandı'],['unknown','Doğrulama kanıtı yok']],
  }:{}
  return <div className="analytics-page">
    <PageHeader title={performance?"Performans Analizi":"Müşteri Zekâsı"} actions={<div className="overview-controls">
      <PeriodSelector value={draft?'custom':preset} onChange={value=>{if(value==='custom'&&data)setDraft({from:data.from,to:data.to});else if(value!=='custom'){setDraft(undefined);setPreset(value)}}}/>
      {(cut||segment||layer||Object.values(filters).some(Boolean)||preset!=='all')&&<button className="button button-secondary" type="button" onClick={()=>{
        setCut('');setCutDraft('');setSegment('');setLayer('');setFilters({});setPreset('all');setDraft(undefined);setSelected([])
      }}>Filtreleri temizle</button>}
    </div>}/>
    {draft&&<PeriodDates draft={draft} onChange={setDraft} onApply={()=>{setPeriod(draft);setPreset('custom')}}/>}
    <form className="an-controls an-cut" onSubmit={event=>{event.preventDefault();setCut(cutDraft)}}>
      <label>Analiz kesimi<input type="date" value={cutDraft||data?.to||''} onChange={e=>setCutDraft(e.target.value)}/></label>
      <button className="button button-secondary" type="submit">Kesimi uygula</button>
      <details className="source-note"><summary>Veri kapsamı</summary><p>Bandırma · sentetik veriler · Europe/Istanbul. İşlemler seçili gözlem ve kesim ile sınırlı.</p></details>
    </form>
    {!result&&<SkeletonLoader label="Müşteri analitiği yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&<>
      <p className="supporting-text">{data.from} – {data.to} · {new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(data.asOf))} kesimi</p>
      <section className="an-kpis" aria-label="Analitik göstergeleri">{data.metrics.map((row,i)=>row.value===null?null:
        <KPICard key={row.label} label={row.label} value={number(row.value)} icon={icons[i]} emphasis={i===0}/>)}</section>
      <div className="bento-grid an-grid">
        {!performance&&<><section className="card an-panel" aria-label="RFM matrisi"><header><h2>RFM matrisi</h2><button className="text-action" type="button" onClick={()=>setExpanded('matrix')}>Detayları Gör ↗</button></header>
          <div className="an-controls"><label>Segment<select value={segment} onChange={event=>setSegment(event.target.value)}><option value="">Tümü</option>
            {Object.entries(segments).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
            {data.admin&&<label>M katmanı<select value={layer} onChange={event=>setLayer(event.target.value)}><option value="">Tümü</option>
              {[1,2,3,4,5].map(m=><option key={m}>{m}</option>)}</select></label>}</div>
          <Matrix data={data} onPick={pickCell}/>
        </section>
        {data.admin?<section className="card an-panel" aria-label="Üç boyutlu RFM küpü"><header><h2>RFM küpü</h2>
          <button className="text-action" type="button" onClick={()=>setExpanded('cube')}>Küpü büyüt</button></header><Cube rows={data.cube} onPick={pickCell}/></section>:
          <section className="card an-panel" aria-label="İşlem sıklığı"><header><h2>İşlem sıklığı</h2></header>
            <div className="an-frequency">{data.frequency.map(row=><div key={row.label}><span>{row.label} işlem</span><meter value={row.count}
              max={Math.max(1,...data.frequency.map(item=>item.count))} aria-label={row.label+' işlem yapan öğrenci'}/><strong>{row.count}</strong></div>)}</div></section>}
        <section className="card an-panel an-wide" aria-label="Segment karşılaştırması"><header><h2>Segment karşılaştırması</h2>
          <button className="text-action" type="button" onClick={()=>setExpanded('segments')}>Detayları Gör ↗</button></header>
          <div className="pred-segments">
            <div className="an-diagnostic">{[...data.segments].sort((a,b)=>(b.count??-1)-(a.count??-1)).map(row=><button key={row.id}
              type="button" aria-pressed={spotlight?.id===row.id} onClick={()=>setSegment(segment===row.id?'':row.id)}>
              <span>{segments[row.id]}</span><meter max={Math.max(1,...data.segments.map(item=>item.count??0))} value={row.count??0}/>
              <strong>{number(row.count)}</strong></button>)}</div>
            {spotlight&&<div className="pred-profile"><h3>{segments[spotlight.id]}</h3>
              <p>Medyan {number(spotlight.days)} gün · {number(spotlight.frequency)} işlem</p>
              {data.admin&&<p>Medyan harcama · {tl(spotlight.money??null)}</p>}
              <p>Tekrar {pct(spotlight.repeat)} · Pasif {pct(spotlight.passive)}</p><p>Baskın ilk kategori · {spotlight.category}</p>
              {spotlight.count?<Link className="text-action" to={'/pazarlama?segment='+spotlight.id}>İzinli kitleyi aç</Link>:null}</div>}
          </div>
        </section>
        <ChartFocusDialog title="Segment karşılaştırma tablosu" open={expanded==='segments'} onClose={()=>setExpanded(undefined)}>
          <div className="an-scroll"><table className="an-compare"><caption className="sr-only">Segment ölçüleri</caption><thead><tr>
            {['Segment','Öğrenci','Medyan gün','Medyan işlem',...(data.admin?['Medyan harcama']:[]),'Tekrar','İlk kategori','Pasif','Hedef kitle'].map(label=><th key={label}>{label}</th>)}</tr></thead>
            <tbody>{data.segments.map(row=><tr key={row.id}><th scope="row"><button type="button" className="text-action" aria-pressed={segment===row.id}
              onClick={()=>setSegment(value=>value===row.id?'':row.id)}>{segments[row.id]}</button></th><td>{number(row.count)}</td><td>{number(row.days)}</td>
              <td>{number(row.frequency)}</td>{data.admin&&<td>{tl(row.money??null)}</td>}<td>{pct(row.repeat)}</td><td>{row.category}</td><td>{pct(row.passive)}</td>
              <td>{row.count?<Link className="text-action" to={'/pazarlama?segment='+row.id}>İzinli kitleyi aç</Link>:'—'}</td></tr>)}</tbody></table></div>
        </ChartFocusDialog>
        <section className="card an-panel an-wide" aria-label="Kohort ısı haritası"><header><h2>Kohort ısı haritası</h2>
          <div className="an-controls"><button className="text-action" type="button" aria-pressed={counts} onClick={()=>setCounts(!counts)}>{counts?'Oranı göster':'Adedi göster'}</button>
            <button className="text-action" type="button" onClick={()=>setExpanded('cohorts')}>Detayları Gör ↗</button></div></header>
          <div className="an-controls">{Object.entries(options).map(([key,rows])=><label key={key}>{filterLabels[key]}<select value={filters[key]??''}
            onChange={event=>{setSelected([]);setFilters(old=>({...old,[key]:event.target.value}))}}><option value="">Tümü</option>
            {rows.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>)}
            <label>{filterLabels.month}<input type="month" value={filters.month??''} onChange={event=>setFilters(old=>({...old,month:event.target.value}))}/></label></div>
          <CohortGrid rows={data.cohorts} counts={counts} onPick={compare}/>
        </section>
        <section className="card an-panel" aria-label="Müşteri bağlılığı"><header><h2>Müşteri bağlılığı</h2></header>
          <Retention rows={line.length?line:data.cohorts.slice(0,2)}/>
          <p className="supporting-text">Medyan ikinci işlem · {number(data.secondMedian)} gün · 60 günlük gözlem</p>
        </section>
        </>}{performance&&<><section className="card an-panel an-wide" aria-label="Segment geçişleri"><header><h2>Segment geçişleri</h2></header>
          <p className="supporting-text">{data.comparison.before} → {data.comparison.after} · Eşit gözlem süreleri</p>
          <Flow rows={data.flows} onPick={row=>setDrill({title:row.from+' → '+row.to,body:row.count+' benzersiz öğrenci'})}/>
        </section>
        <section className="card an-panel an-wide" aria-label="Tanılayıcı müşteri analitiği"><header><h2>Müşteri davranışı</h2>
          <label>Karşılaştırma<select value={group} onChange={event=>setGroup(event.target.value)}>
            {[...new Set(data.diagnostic.map(row=>row.group))].map(label=><option key={label}>{label}</option>)}</select></label></header>
          <p className="supporting-text">14–60. gün tekrar teslim oranı · 60 günlük izlem · Gözlenen ilişki</p>
          <div className="an-diagnostic">{data.diagnostic.filter(row=>row.group===group).map(row=><button type="button" key={row.label}
            title={row.repeat+' / '+row.sample+' tekrar · '+row.passive+' pasif'} onClick={()=>setDrill({title:row.label,body:row.repeat+' / '+row.sample+' tekrar teslim · '+row.passive+' / '+row.sample+' pasif'})}>
            <span>{row.label}</span><span className="an-dot"><i style={{left:row.repeat/row.sample*100+'%'}}/></span>
            <strong>{pct(row.repeat/row.sample)} · n={row.sample}</strong></button>)}</div>
        </section>
      </>}</div>
      <ChartFocusDialog title={expanded==='cohorts'?'Kohort verileri':expanded==='cube'?'RFM küpü ayrıntısı':'RFM matrisi ayrıntısı'}
        open={Boolean(expanded)&&expanded!=='segments'} onClose={()=>setExpanded(undefined)}>
        {expanded==='cohorts'?<CohortGrid rows={data.cohorts} counts={counts} onPick={value=>{compare(value);setExpanded(undefined)}}/>:
          expanded==='cube'?<Cube rows={data.cube} onPick={row=>{setExpanded(undefined);pickCell(row)}}/>:
            <Matrix data={data} onPick={row=>{setExpanded(undefined);pickCell(row)}}/>}
      </ChartFocusDialog>
    </>}
    <ChartFocusDialog title={drill?.title??'Analitik ayrıntı'} open={Boolean(drill)&&!student} onClose={()=>setDrill(undefined)}>
      <p>{drill?.body}</p>
      {members?.error&&<ErrorState message={members.error}/>}
      {members?.data&&<><ul>{members.data.rows.map(row=><li key={row.id}><button className="text-action" onClick={()=>setStudent(row.id)} type="button">
        {row.name} · {row.code}</button></li>)}</ul>
        <div className="an-controls"><button className="button button-secondary" type="button" disabled={page===1} onClick={()=>setPage(page-1)}>Önceki</button>
          <button className="button button-secondary" type="button" disabled={page*members.data.size>=members.data.total} onClick={()=>setPage(page+1)}>Sonraki</button></div></>}
    </ChartFocusDialog>
    <StudentProfileDrawer id={student} dateQuery={data?'preset=custom&from='+data.from+'&to='+data.to:query.toString()}
      onClose={()=>setStudent(null)} onSaved={()=>{}}/>
  </div>
}
