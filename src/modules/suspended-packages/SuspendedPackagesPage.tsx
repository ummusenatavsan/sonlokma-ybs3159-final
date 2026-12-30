import { useState } from 'react'
import { useDemoSession } from '../../auth/DemoSession'
import { HandHeart,HeartHandshake,Package,PackageCheck,UsersRound,Wallet } from 'lucide-react'
import { PageHeader,ErrorState,SkeletonLoader,BadgeImage } from '../../components/ui/Feedback'
import { badgeAssets } from '../../data/badgeAssets'
import { badges } from '../../domain/students'
import { KPICard } from '../../components/ui/KPICard'
import { PeriodDates,PeriodSelector,type DateDraft } from '../../components/ui/PeriodControls'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { useDemoQuery } from '../students/useStudentsQuery'
import { BusinessDrawer } from '../businesses/BusinessDetails'
import type { OverviewPreset } from '../../domain/overview'
import { packageStates,volunteerSegments,type BusinessPoint,type Metric,type SuspendedOverview } from '../../domain/suspended'
import { SuspendedDirectory,SuspendedDetail } from './SuspendedPanels'
import './suspended.css'

const icons=[UsersRound,HeartHandshake,Package,HandHeart,PackageCheck,Wallet]
const number=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1})
const money=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'})
export const amount=(value:number|null,financial=false)=>value===null?'—':financial?money.format(value/100):number.format(value)
export const percentage=(value:number|null)=>value===null?'Ölçüm yok':'%'+number.format(value*100)
const date=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeZone:'Europe/Istanbul'})
const shortMonth=new Intl.DateTimeFormat('tr-TR',{month:'short',timeZone:'Europe/Istanbul'})
export const formattedDate=(value:string|null)=>value?date.format(new Date(value.length===10?value+'T12:00:00+03:00':value)):'—'
const trendLabels:Record<Metric,string>={amount:'Katkı tutarı',units:'Finanse edilen paket',people:'Katkı yapan gönüllü',first:'İlk kez katkı yapan',repeat:'Daha önce katkı yapan'}
const measures:Record<Exclude<keyof BusinessPoint,'id'|'name'>,string>={funded:'Finanse edilen',published:'Kullanılabilir',
  allocated:'Rezerve edilen',delivered:'Teslim edilen',canceled:'İptal edilen',expired:'Süresi dolan',rate:'Teslim başarı oranı'}
type Selection={type:'volunteers'|'packages';filters:Record<string,string>}
const series=['#4a2848','#785674','#c4422a','#ff8f3d','#ffc93d','#69566a','#ebd4cf','#514b59']

export function SuspendedPackagesPage(){
  const {session}=useDemoSession()
  const [preset,setPreset]=useState<OverviewPreset>('all'),[period,setPeriod]=useState<DateDraft>(),[draft,setDraft]=useState<DateDraft>()
  const [scale,setScale]=useState('month'),[metric,setMetric]=useState<Metric>('amount'),[highlight,setHighlight]=useState<string>()
  const [sort,setSort]=useState<keyof typeof measures>('funded')
  const [directory,setDirectory]=useState<Selection>(),[profile,setProfile]=useState<{type:Selection['type'];id:string;query:string}>()
  const [business,setBusiness]=useState<string|null>(null),[enlarged,setEnlarged]=useState(false)
  const [aggregate,setAggregate]=useState<{label:string;value:number|null;money?:boolean}>()
  const query=new URLSearchParams({preset,scale})
  if(preset==='custom'&&period){query.set('from',period.from);query.set('to',period.to)}
  const {result,retry}=useDemoQuery<SuspendedOverview>('/api/demo/suspended/overview?'+query,
    session?.sunum&&session.role==='ADMIN'?45000:undefined)
  const data=result?.data
  const show=(type:Selection['type'],filters:Record<string,string>={})=>setDirectory({type,filters})
  const drill=(index:number)=>{
    if(!data)return
    if(!data.privateDirectory&&!data.limited){setAggregate(data.metrics[index]);return}
    if(index<2&&data.privateDirectory){show('volunteers',index===1?{segment:'active'}:{});return}
    if(index===5){setMetric('amount');setEnlarged(true);return}
    if(index===2)show('packages',{scope:'funded'})
    if(index===3)show('packages',{state:'published'})
    if(index===4)show('packages',{scope:'delivered'})
  }
  const graph=(expanded=false)=>data&&<Trend data={data.trend} metric={metric} selected={highlight}
    onSelect={point=>{setHighlight(point.from);if(data.privateDirectory){setEnlarged(false);show('packages',{from:point.from,to:point.to,scope:'funded'})}}} expanded={expanded}/>
  return <div className="suspended-page">
    <PageHeader title="Askıda Paket" actions={<div className="overview-controls">
      <PeriodSelector value={draft?'custom':preset} onChange={value=>{
        if(value==='custom'&&data)setDraft({from:data.from,to:data.to})
        else if(value!=='custom'){setDraft(undefined);setPreset(value)}
      }}/>
      {data?.privateDirectory&&<button className="button" onClick={()=>show('volunteers')} type="button">Gönüllüleri Gör</button>}
      {data&&(data.privateDirectory||data.limited)&&<button className="button button-secondary" onClick={()=>show('packages')} type="button">Paketleri Gör</button>}
    </div>}/>
    {draft&&<PeriodDates draft={draft} onChange={setDraft} onApply={()=>{setPeriod(draft);setPreset('custom')}}/>}
    {!result&&<SkeletonLoader label="Dayanışma göstergeleri yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&<>
      <div className="sp-context"><strong>{data.limited?'İlişkili destek vakaları':'Bandırma'}</strong>
        <span>{formattedDate(data.from)} – {formattedDate(data.to)}</span>
        <details className="source-note"><summary>Veri kaynağı</summary><p>Sentetik katkı ve teslim kayıtları · Europe/Istanbul. Öğrenci fiyatı 0 TL.</p></details></div>
      <section className="sp-kpis" aria-label="Askıda paket göstergeleri">{data.metrics.map((row,i)=>{
        const enabled=row.value!==null
        return <KPICard key={row.key} label={row.label} icon={icons[i]} value={amount(row.value,row.money)} emphasis={i===4}
          action={enabled?<button className="icon-button" type="button" onClick={()=>drill(i)} aria-label={row.label+' ayrıntısı'}>↗</button>:undefined}/>
      })}</section>
      <div className="bento-grid sp-grid">
        {!data.limited&&<section className="card sp-panel sp-main" aria-label="Katkı trendi"><header><h2>Katkı trendi</h2>
          <button className="text-action" onClick={()=>setEnlarged(true)} type="button">Detayları Gör ↗</button></header>
          <div className="sp-controls"><label>Ölçü<select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
            {Object.entries(trendLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
          <label>Aralık<select value={scale} onChange={e=>setScale(e.target.value)}><option value="month">Aylık</option><option value="week">Haftalık</option><option value="day">Günlük</option></select></label></div>
          {graph()}</section>}
        <section className="card sp-panel" aria-label="Paket durum analizi"><header><h2>Paket durum analizi</h2></header>
          <div className="sp-status">{data.states.map((row,i)=><button key={row.key} type="button" title={packageStates[row.key]+': '+row.count}
            onClick={()=>data.privateDirectory||data.limited?show('packages',{state:row.key}):setAggregate({label:packageStates[row.key],value:row.count})}>
            <i style={{background:series[i]}}/><span>{packageStates[row.key]}</span><strong>{row.count}</strong>
          </button>)}</div></section>
        {!data.limited&&<>
          <section className="card sp-panel" aria-label="Gönüllü yaşam döngüsü"><header><h2>Gönüllü yaşam döngüsü</h2></header>
            <p className="supporting-text">{data.segments.filter(row=>row.key!=='passive'&&row.key!=='never').reduce((sum,row)=>sum+row.count,0)} aktif · son 90 gün</p>
            <div className="sp-ring-layout"><Ring rows={data.segments.map(row=>row.count)} onSelect={index=>{
              const key=data.segments[index].key;setHighlight(key);if(data.privateDirectory)show('volunteers',{segment:key})
            }} labels={data.segments.map(row=>volunteerSegments[row.key])}/>
              <div className="sp-status">{data.segments.map((row,i)=><button key={row.key} type="button" aria-pressed={highlight===row.key}
                onClick={()=>{setHighlight(row.key);if(data.privateDirectory)show('volunteers',{segment:row.key})}}>
                <i style={{background:series[i]}}/><span>{volunteerSegments[row.key]}</span><strong>{row.count}</strong></button>)}</div>
            </div></section>
          <section className="card sp-panel" aria-label="Gönüllü RFM analizi"><header><h2>Gönüllü RFM</h2></header>
            <table className="sp-matrix"><caption>Son katkıdan geçen gün × dönem içi katkı adedi</caption>
              <thead><tr><th>Gün</th><th>1 katkı</th><th>2 katkı</th><th>3+ katkı</th></tr></thead>
              <tbody>{['0–74','75–89','90+'].map(label=><tr key={label}><th scope="row">{label}</th>
                {data.matrix.filter(row=>row.band===label).map(row=><td key={row.frequency}><button type="button"
                  title={row.count+' gönüllü · '+amount(row.amount,true)} onClick={()=>data.privateDirectory?show('volunteers',{band:label,frequency:String(row.frequency)}):setHighlight(label+':'+row.frequency)}
                  aria-pressed={highlight===label+':'+row.frequency} style={{background:row.count?'var(--tint)':'var(--surface)'}}>{row.count}
                  <small>{amount(row.amount,true)}</small></button></td>)}</tr>)}</tbody></table>
          </section>
        </>}
        <section className="card sp-panel sp-main" aria-label="İşletme performansı"><header><h2>İşletme performansı</h2></header>
          <label>Karşılaştırma ölçüsü<select value={data.limited&&sort==='funded'?'delivered':sort} onChange={e=>setSort(e.target.value as keyof typeof measures)}>
            {Object.entries(measures).filter(([id])=>!data.limited||id!=='funded').map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
          <div className="sp-businesses">{[...data.businesses].sort((a,b)=>(b[data.limited&&sort==='funded'?'delivered':sort]??-1)-(a[data.limited&&sort==='funded'?'delivered':sort]??-1)).map(row=>{
            const key=data.limited&&sort==='funded'?'delivered':sort,value=row[key]
            const max=Math.max(1,...data.businesses.map(item=>item[key]??0))
            return <button key={row.id} type="button" onClick={()=>setBusiness(row.id)} title={row.name+' · İşletme 360°'}>
              <span>{row.name}</span><strong>{key==='rate'?percentage(value):amount(value)}</strong>
              <i aria-hidden="true"><b style={{width:(value??0)*100/max+'%'}}/></i></button>
          })}</div></section>
        <section className="card sp-panel sp-impact" aria-label="Sosyal etki göstergeleri"><header><h2>Sosyal etki</h2></header>
          <dl>{[
            ['Desteklenen öğrenci',amount(data.impact.students)],['Teslim edilen paket',amount(data.impact.delivered)],
            ...(!data.limited?[['Gönüllü katkısı',amount(data.impact.amount,true)],['Tekrar katkı oranı',percentage(data.impact.repeat)]]:[]),
            ['Tahsis teslim başarısı',percentage(data.impact.success)]
          ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <h3>Yararlanma anındaki rozet</h3>
          <div className="sp-badges">{data.impact.badges.map(row=>{
            const badge=badges.find(item=>item.label===row.label)
            return <span key={row.label}>{badge&&<BadgeImage src={badgeAssets[badge.id].src} name={row.label} size="table"/>}
              {row.label} <strong>{row.count}</strong></span>
          })}
            <span>Uygunluk geçmişi eksik <strong>{data.impact.unknownBadges}</strong></span></div>
        </section>
      </div>
      <ChartFocusDialog title="Katkı trendi ayrıntısı" open={enlarged} onClose={()=>setEnlarged(false)}>{graph(true)}</ChartFocusDialog>
      <ChartFocusDialog title={aggregate?.label??'Askıda paket özeti'} open={Boolean(aggregate)} onClose={()=>setAggregate(undefined)}>
        {aggregate&&<dl className="sp-facts"><div><dt>{aggregate.label}</dt><dd>{amount(aggregate.value,aggregate.money)}</dd></div>
          <div><dt>Dönem</dt><dd>{formattedDate(data.from)} – {formattedDate(data.to)}</dd></div></dl>}
      </ChartFocusDialog>
      {directory&&<SuspendedDirectory key={JSON.stringify(directory)} type={directory.type} initial={directory.filters} query={query.toString()}
        onClose={()=>setDirectory(undefined)} onOpen={(id,periodQuery)=>{setProfile({type:directory.type,id,query:periodQuery});setDirectory(undefined)}}/>}
    </>}
    <SuspendedDetail detail={profile} onClose={()=>setProfile(undefined)}/>
    <BusinessDrawer id={business} query={query.toString()} onClose={()=>setBusiness(null)} onSaved={()=>{}}/>
  </div>
}

function Ring({rows,labels,onSelect}:{rows:number[];labels:string[];onSelect:(i:number)=>void}){
  const total=rows.reduce((sum,row)=>sum+row,0)
  let offset=0
  return <svg viewBox="0 0 120 120" aria-label="Gönüllü yaşam döngüsü dağılımı" className="sp-ring">
    <circle cx="60" cy="60" r="42" fill="none" stroke="var(--tint)" strokeWidth="18"/>
    {rows.map((count,i)=>{
      if(!count)return null
      const width=count/total*100,start=offset
      offset+=width
      return <circle key={i} cx="60" cy="60" r="42" pathLength="100" transform="rotate(-90 60 60)" stroke={series[i]}
        fill="none" strokeWidth="18" strokeDasharray={width+' '+(100-width)} strokeDashoffset={-start}
        role="button" tabIndex={0} aria-label={labels[i]+' '+count} onClick={()=>onSelect(i)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(i)}}}><title>{labels[i]} · {count}</title></circle>
    })}
    <text x="60" y="66" textAnchor="middle">{total}</text>
  </svg>
}

function Trend({data,metric,selected,onSelect,expanded}:{data:SuspendedOverview['trend'];metric:Metric;selected?:string;
  onSelect:(point:SuspendedOverview['trend'][number])=>void;expanded:boolean}){
  const [focused,setFocused]=useState<string>()
  const point=data.find(row=>row.from===(focused??selected))
  const maximum=Math.max(1,...data.map(row=>row[metric]??0))
  return <><p className="supporting-text" role="status">{point?formattedDate(point.from)+' · '+amount(point[metric],metric==='amount'):trendLabels[metric]}</p>
    <div className="sp-trend-scroll"><div className="sp-trend" data-dense={data.length>14} style={{gridTemplateColumns:'repeat('+Math.max(1,data.length)+',minmax(32px,1fr))'}}>
      {data.map(row=><button key={row.from} type="button" aria-label={formattedDate(row.from)+' · '+amount(row[metric],metric==='amount')}
        onMouseEnter={()=>setFocused(row.from)} onMouseLeave={()=>setFocused(undefined)} onFocus={()=>setFocused(row.from)} onBlur={()=>setFocused(undefined)}
        aria-pressed={row.from===selected} onClick={()=>onSelect(row)}>
        <span><i style={{height:(row[metric]??0)*100/maximum+'%'}}/></span><small>{
          row.from.endsWith('-01')&&row.from.slice(0,7)===row.to.slice(0,7)&&row.from!==row.to?
            shortMonth.format(new Date(row.from+'T12:00:00+03:00')):row.from.slice(5).split('-').reverse().join('.')
        }</small></button>)}
    </div></div>
    {expanded&&<table><caption>{trendLabels[metric]}</caption><thead><tr><th>Dönem</th><th>Değer</th></tr></thead>
      <tbody>{data.map(row=><tr key={row.from}><th scope="row">{formattedDate(row.from)}</th><td>{amount(row[metric],metric==='amount')}</td></tr>)}</tbody></table>}</>
}
