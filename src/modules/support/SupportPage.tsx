import { useState } from 'react'
import { useDemoSession } from '../../auth/DemoSession'
import { ArrowUpRight,Clock3,Headphones,Info,List,MessageCircle,ShieldCheck,Star,Timer,TicketCheck } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useDemoQuery } from '../students/useStudentsQuery'
import { PeriodDates,PeriodSelector,type DateDraft } from '../../components/ui/PeriodControls'
import { ErrorState,PageHeader,SkeletonLoader,StatusIndicator } from '../../components/ui/Feedback'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { KPICard } from '../../components/ui/KPICard'
import { Tooltip } from '../../components/ui/Tooltip'
import { priorities,slaStates,type SupportOverview } from '../../domain/support'
import type { OverviewPreset } from '../../domain/overview'
import { Queue,SupportDrawer } from './SupportPanels'
import './support.css'

const icons=[Headphones,TicketCheck,MessageCircle,ShieldCheck,Clock3,Timer]
const metricLabels=['Toplam destek talebi','Açık ve işlemde','İlk yanıt bekleyen','İlk yanıt hedefi başarısı','Medyan ilk yanıt süresi','Medyan çözüm süresi']
const metricScopes=['','active','unanswered','measured','replied','resolved']
function Track({counts,max}:{counts:{status:string;value:number}[];max:number}){
  return <span className="support-track" aria-hidden="true">{counts.map(row=><i key={row.status} data-mark={row.status} style={{width:row.value/max*100+'%'}}/>)}</span>
}
const localized=new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Istanbul'})
export const shortDate=(value:string)=>localized.format(new Date(value.length===10?value+'T12:00:00+03:00':value))
export const display=(value:number|null,unit?:string)=>value===null?'Ölçüm yok':new Intl.NumberFormat('tr-TR',
  {style:unit==='percent'?'percent':'decimal',maximumFractionDigits:1}).format(value)+(unit==='hours'?' sa.':'')
const comparisons=['on_time','late','waiting','overdue'] as const
type Pick = Record<string,string>
function SlaChart({data,onPick}:{data:SupportOverview;onPick:(pick:Pick)=>void}){
  return <><div className="support-sla">{data.sla.map(row=>{
    const total=comparisons.reduce((sum,key)=>sum+row.counts[key],0)
    return <section key={row.priority}><h3>{priorities[row.priority]} · {row.priority==='urgent'?2:24} saat</h3>
      {total>0?<div className="support-stack" aria-label={priorities[row.priority]+' SLA dağılımı'}>{comparisons.filter(key=>row.counts[key]>0).map(key=>
        <button key={key} type="button" data-sla={key} style={{flexGrow:row.counts[key]}}
          title={slaStates[key]+' · '+row.counts[key]+' / '+total+' · '+display(row.counts[key]/total,'percent')}
          aria-description={display(row.counts[key]/total,'percent')??undefined} aria-label={slaStates[key]+' '+row.counts[key]+' talep'}
          onClick={()=>onPick({priority:row.priority,sla:key})}>{row.counts[key]}</button>)}</div>:<p className="supporting-text">Hedef kanıtı yok.</p>}
      {row.counts.unknown>0&&<button className="text-action" type="button" onClick={()=>onPick({priority:row.priority,sla:'unknown'})}>Ölçüm verisi eksik · {row.counts.unknown}</button>}
    </section>
  })}</div><ul className="support-legend">{comparisons.map(key=><li key={key}><i data-sla={key}/>{slaStates[key]}</li>)}</ul></>
}
export function SupportPage(){
  const {session}=useDemoSession()
  const [url]=useSearchParams()
  const [preset,setPreset]=useState<OverviewPreset>('all'),[draft,setDraft]=useState<DateDraft>(),[period,setPeriod]=useState<DateDraft>()
  const [revision,setRevision]=useState(0),[pick,setPick]=useState<Pick|null>(()=>url.get('kuyruk')==='1'?{sla:url.get('sla')??''}:null)
  const [detail,setDetail]=useState<{id:string;query:string}|null>(null),[expanded,setExpanded]=useState(false)
  const query=new URLSearchParams({preset,rev:String(revision)})
  if(period&&preset==='custom'){query.set('from',period.from);query.set('to',period.to)}
  const {result,retry}=useDemoQuery<SupportOverview>('/api/demo/support/overview?'+query,session?.sunum?45000:undefined)
  const data=result?.data
  return <div className="support-page">
    <PageHeader title="Müşteri Hizmetleri" actions={<div className="overview-controls">
      <PeriodSelector value={draft?'custom':preset} onChange={value=>{if(value==='custom')setDraft({from:data?.from??'2026-01-01',to:data?.to??'2026-12-24'})
        else{setDraft(undefined);setPreset(value)}}}/>
      <button className="button" type="button" onClick={()=>setPick({})}><List size={16} aria-hidden="true"/> Talepleri Gör</button>
    </div>}/>
    {draft&&<PeriodDates draft={draft} onChange={setDraft} onApply={()=>{setPeriod(draft);setPreset('custom')}}/>}
    {!result&&<SkeletonLoader label="Destek göstergeleri yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&<>
      <div className="support-context"><StatusIndicator tone="info" label={data.workload?'Tüm yetkili vakalar':'Yetkili kuyruğum'}/>
        <span>{shortDate(data.from)} – {shortDate(data.to)}</span>
        <details className="source-note"><summary>Bandırma · Veri kaynağı</summary><p>{session?.sunum?'Tarihsel arşiv ve varsa atanmış web prototipi talepleri.':'Sentetik CRM kayıtları ve yerel test işlemleri.'} Saat dilimi Europe/Istanbul.</p></details></div>
      <section className="support-kpis" aria-label="Destek göstergeleri">{data.metrics.map((metric,index)=>
        <KPICard key={metric.label} label={metricLabels[index]} icon={icons[index]} emphasis={index===0} value={display(metric.value,metric.unit)}
          action={<button className="icon-button support-kpi-open" aria-label={metricLabels[index]+' taleplerini aç'} type="button"
            onClick={()=>setPick(metricScopes[index]?{scope:metricScopes[index]}:{})}><ArrowUpRight size={15} aria-hidden="true"/></button>}
          footer={index>=3?<div className="support-kpi-foot">
            {index===3&&<small>{data.met} / {data.measured} ölçülebilir hedef</small>}
            <Tooltip label={index===3?'İlk insan yanıtı için zaman hedefi. Acil 2, normal 24 saat.':'Süreler sıralandığında ortada kalan değer.'}>
              <Info size={14} aria-label={index===3?'SLA nedir?':'Medyan nedir?'}/></Tooltip></div>:undefined}/>)}</section>
      <div className="bento-grid support-bento">
        <section className="card support-panel support-sla-card"><header><h2>İlk yanıt SLA performansı</h2>
          <button className="text-action" type="button" onClick={()=>setExpanded(true)}>Detayları Gör ↗</button></header>
          <SlaChart data={data} onPick={setPick}/></section>
        <section className="card support-panel"><header><h2>Şikâyet analizi</h2></header>
          <ul className="support-legend"><li><i data-mark="verified"/>Doğrulandı</li><li><i data-mark="pending"/>İnceleme bekliyor</li><li><i data-mark="unverified"/>Doğrulanmadı</li></ul>
          {data.complaints.some(row=>row.verified+row.pending+row.unverified>0)?<div className="support-bars">
            {data.complaints.map(row=><button key={row.key} type="button" onClick={()=>setPick({category:row.key})}
              title={row.verified+' doğrulandı · '+row.pending+' bekliyor · '+row.unverified+' doğrulanmadı'}>
              <span>{row.label}</span><strong>{row.verified+row.pending+row.unverified}</strong>
              <Track max={Math.max(1,...data.complaints.map(item=>item.verified+item.pending+item.unverified))}
                counts={[{status:'verified',value:row.verified},{status:'pending',value:row.pending},{status:'unverified',value:row.unverified}]}/>
              <small>{row.verified} doğrulandı · {row.pending} bekliyor · {row.unverified} doğrulanmadı · {
                display(row.verified+row.pending+row.unverified?row.verified/(row.verified+row.pending+row.unverified):null,'percent')
              } · Güven puanı etkisi {row.impact}</small>
            </button>)}</div>:<p className="supporting-text">Bu kapsamda şikâyet kaydı yok.</p>}</section>
        {data.workload&&<section className="card support-panel"><header><h2>Personel iş yükü</h2></header>
          <ul className="support-legend"><li><i data-mark="open"/>Açık</li><li><i data-mark="in_progress"/>İşlemde</li><li><i data-mark="resolved"/>Çözümlendi</li></ul>
          <div className="support-bars">{data.workload.map(row=><button key={row.id} type="button" onClick={()=>setPick({staff:row.id})}>
            <span>{row.name}</span><strong>{row.open+row.inProgress} aktif</strong>
            <Track max={Math.max(1,...data.workload!.map(person=>person.open+person.inProgress+person.resolved))}
              counts={[{status:'open',value:row.open},{status:'in_progress',value:row.inProgress},{status:'resolved',value:row.resolved}]}/>
            <small>{row.open} açık · {row.inProgress} işlemde · {row.resolved} çözüldü · {row.urgent} acil · SLA {display(row.measured?row.met/row.measured:null,'percent')} ({row.met}/{row.measured})</small>
          </button>)}</div></section>}
        <section className="card support-panel"><header><h2>Çözüm sonrası memnuniyet</h2></header>
          <div className="support-score"><strong>{display(data.satisfaction.mean)}{data.satisfaction.mean!==null?' / 5':''}</strong>
            <span>{data.satisfaction.count} / {data.satisfaction.eligible} çözümlenmiş talepte yanıt · {display(data.satisfaction.eligible?data.satisfaction.count/data.satisfaction.eligible:null,'percent')}</span></div>
          {data.satisfaction.count>0&&<div className="support-stars">{data.satisfaction.counts.map((value,i)=><button key={i} type="button"
            aria-label={(i+1)+' yıldız · '+value+' yanıt'} title={display(value/data.satisfaction.count,'percent')} onClick={()=>setPick({rating:String(i+1)})}>
            <strong>{value}</strong><span className="support-star-column" aria-hidden="true"><i style={{height:value/Math.max(...data.satisfaction.counts)*100+'%'}}/></span>
            <span><Star size={13} aria-hidden="true"/> {i+1}</span>
          </button>)}</div>}
        </section>
      </div>
      <Queue key={pick?JSON.stringify(pick):'closed'} filters={data.filters} initial={pick} query={query.toString()}
        onClose={()=>setPick(null)} onOpen={(id,query)=>{setPick(null);setDetail({id,query})}}/>
      <ChartFocusDialog open={expanded} title="İlk yanıt SLA kapsamı" onClose={()=>setExpanded(false)}>
        <SlaChart data={data} onPick={value=>{setExpanded(false);setPick(value)}}/>
        <table className="support-table"><caption>Öncelik ve ilk yanıt durumu</caption>
          <thead><tr><th scope="col">Durum</th><th scope="col">Acil</th><th scope="col">Normal</th></tr></thead>
          <tbody>{Object.entries(slaStates).map(([key,label])=><tr key={key}><th scope="row">{label}</th>
            {data.sla.map(row=><td key={row.priority}>{row.counts[key as keyof typeof slaStates]}</td>)}</tr>)}</tbody></table>
        <p className="supporting-text">Pay {data.met} hedef içi yanıt. Payda {data.measured} hedef içi, gecikmeli veya vadesi geçmiş yanıtsız talep.</p>
      </ChartFocusDialog>
    </>}
    <SupportDrawer id={detail?.id??null} query={detail?detail.query+'&rev='+revision:query.toString()} staff={data?.filters.staff??[]}
      onClose={()=>setDetail(null)} onChange={()=>setRevision(value=>value+1)}/>
  </div>
}
