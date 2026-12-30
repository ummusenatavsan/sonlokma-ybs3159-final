import { useState } from 'react'
import { CalendarClock, List } from 'lucide-react'
import { useDemoSession } from '../../auth/DemoSession'
import { ErrorState, PageHeader, SkeletonLoader, StatusIndicator } from '../../components/ui/Feedback'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { PeriodDates, PeriodSelector, type DateDraft } from '../../components/ui/PeriodControls'
import type { OverviewPreset } from '../../domain/overview'
import { reservationStates,weekdays,type ReservationSummary } from '../../domain/reservations'
import { BusinessDrawer } from '../businesses/BusinessDetails'
import { StudentProfileDrawer } from '../students/StudentDetails'
import { useDemoQuery } from '../students/useStudentsQuery'
import { Comparison,date,Heat,number,Pareto,percent,Trend } from './ReservationCharts'
import { ReservationDirectory,ReservationDrawer } from './ReservationDetails'
import './reservations.css'

const chartNames={heat:'Rezervasyon yoğunluğu',trend:'Standart ve askıda rezervasyonlar',comparison:'Türe göre operasyon sonuçları',pareto:'İptal nedenleri ve taraflar'}
type Chart=keyof typeof chartNames
export function ReservationsPage(){
  const {session}=useDemoSession()
  const marketing=session?.role==='MARKETING', admin=session?.role==='ADMIN'
  const [preset,setPreset]=useState<OverviewPreset>('all'),[draft,setDraft]=useState<DateDraft>(),[period,setPeriod]=useState<DateDraft>()
  const [type,setType]=useState(''),[business,setBusiness]=useState(''),[category,setCategory]=useState('')
  const [mode,setMode]=useState<'booked'|'delivered'>('booked'),[slot,setSlot]=useState('')
  const [revision,setRevision]=useState(0),[details,setDetails]=useState<Chart>()
  const [list,setList]=useState(false),[id,setId]=useState<string|null>(null)
  const [student,setStudent]=useState<string|null>(null),[partner,setPartner]=useState<string|null>(null)
  const dates=new URLSearchParams({preset,compare:'0'})
  if(preset==='custom'&&period){dates.set('from',period.from);dates.set('to',period.to)}
  const params=new URLSearchParams(dates)
  params.set('rev',String(revision))
  for(const [key,value] of Object.entries({type,business,category,slot,mode}))if(value)params.set(key,value)
  const query=params.toString()
  const {result,retry}=useDemoQuery<ReservationSummary>(session?'/api/demo/reservations/overview?'+query:null,
    session?.sunum&&admin?45000:undefined)
  const data=result?.data
  function drill(from:string,to:string){
    setDraft({from,to});setPeriod({from,to});setPreset('custom')
  }
  function chart(kind:Chart){
    if(!data)return null
    if(kind==='heat')return <Heat values={data.heat} slot={slot} delivery={mode==='delivered'} onSelect={id=>setSlot(value=>value===id?'':id)}/>
    if(kind==='trend')return <Trend values={data.trend} onSelect={drill}/>
    if(kind==='comparison')return <Comparison data={data.byType}/>
    return <Pareto causes={data.causes} actors={data.actors}/>
  }
  const context=data?date(data.from)+' – '+date(data.to)+(data.partial?(session?.sunum?' · Gözlem anına kadar':' · 12.00 kesimi'):''):''
  return <div className="reservation-page">
    <PageHeader title="Rezervasyonlar" description={data?.scope} actions={<div className="overview-controls">
      <PeriodSelector value={draft?'custom':preset} onChange={value=>{
        if(value==='custom')setDraft({from:data?.from??'2026-01-01',to:data?.to??'2026-12-24'})
        else{setDraft(undefined);setPreset(value)}
      }}/>
      {!marketing&&<button type="button" className="button" onClick={()=>setList(true)}><List size={16} aria-hidden="true"/> Rezervasyon Detaylarını Gör</button>}
    </div>}/>
    {draft&&<PeriodDates draft={draft} onChange={setDraft} onApply={()=>{setPeriod(draft);setPreset('custom')}}/>}
    <div className="res-filters" aria-label="Operasyon filtreleri">
      <label>Zaman ekseni<select value={mode} onChange={event=>{setMode(event.target.value==='booked'?'booked':'delivered');setSlot('')}}>
        <option value="booked">Ayırtma zamanı</option><option value="delivered">Teslim zamanı</option></select></label>
      <label>Tür<select value={type} onChange={event=>setType(event.target.value)}><option value="">Tümü</option><option value="standard">Standart</option><option value="suspended">Askıda</option></select></label>
      <label>İşletme<select value={business} onChange={event=>setBusiness(event.target.value)}><option value="">Tümü</option>{data?.businesses.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Kategori<select value={category} onChange={event=>setCategory(event.target.value)}><option value="">Tümü</option>{data?.categories.map(row=><option key={row}>{row}</option>)}</select></label>
      {(slot||type||business||category||preset!=='all'||draft||mode!=='booked')&&<button type="button" className="text-action" onClick={()=>{
        setSlot('');setMode('booked');setType('');setBusiness('');setCategory('');setPreset('all');setDraft(undefined)
      }}>Filtreleri temizle</button>}
    </div>
    <div className="res-scope" aria-live="polite"><StatusIndicator tone="info" label="Sentetik · İstanbul"/>
      {context&&<span>{context}</span>}
      {slot&&<button className="filter-chip" type="button" onClick={()=>setSlot('')} aria-label="Saat filtresini kaldır">
        {weekdays[Number(slot.split(':')[0])]} {slot.split(':')[1].padStart(2,'0')}:00 ×</button>}
    </div>
    {!result&&<SkeletonLoader label="Operasyon analitiği yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&<>
      <section className="res-kpis" aria-label="Rezervasyon göstergeleri">
        <article className="card res-kpi" data-lead="true"><h2>Toplam rezervasyon</h2><strong>{number(data.total)}</strong></article>
        {(Object.keys(reservationStates) as (keyof typeof reservationStates)[]).filter(key=>key!=='unknown'||data.counts.unknown>0)
          .map(key=><article className="card res-kpi" key={key}><h2>{reservationStates[key]}</h2><strong>{number(data.counts[key])}</strong></article>)}
        <article className="card res-kpi"><h2>İptal oranı</h2><strong>{percent(data.counts.canceled,data.total)}</strong></article>
      </section>
      <div className="res-panels bento-grid">
        {(Object.keys(chartNames) as Chart[]).map(kind=><section key={kind} className="card res-panel" data-chart={kind} aria-label={chartNames[kind]}>
          <header><h2>{chartNames[kind]}</h2><button className="text-action" type="button" aria-label={chartNames[kind]+' detaylarını gör'}
            onClick={()=>setDetails(kind)}>Detayları Gör ↗</button></header>{chart(kind)}
        </section>)}
        <section className="card res-panel res-delivery">
          <header><h2>Teslimat Performansı</h2><CalendarClock size={20} aria-hidden="true"/></header>
          <dl className="res-facts">
            <div><dt>Fiziksel paket · teslim zamanı</dt><dd>{number(data.physical)}</dd></div>
            <div><dt>Teslim başarısı · terminal</dt><dd>{data.success===null?'—':'%'+number(data.success)}</dd></div>
            {data.timely&&<>
              <div><dt>Doğrulanmış pencere içinde</dt><dd>{number(data.timely.within)} / {number(data.timely.measured)} · {percent(data.timely.within,data.timely.measured)}</dd></div>
              <div><dt>Pencere dışında</dt><dd>{number(data.timely.outside)}</dd></div>
              <div><dt>Zaman kanıtı eksik</dt><dd>{number(data.timely.unknown)}</dd></div>
            </>}
          </dl>
        </section>
      </div>
    </>}
    <ChartFocusDialog title={details?chartNames[details]:'Operasyon analizi'} open={Boolean(details)} onClose={()=>setDetails(undefined)}>
      <p className="supporting-text">{context} · {mode==='booked'?'Ayırtma zamanı':'Teslim zamanı'}</p>
      {details&&chart(details)}
      {details==='trend'&&data&&<div className="res-scroll"><table className="res-table"><caption>Dönem rezervasyon adetleri</caption><thead><tr><th>Dönem</th><th>Standart</th><th>Askıda</th></tr></thead>
        <tbody>{data.trend.map(row=><tr key={row.from}><th scope="row">{date(row.from)} – {date(row.to)}</th><td>{row.standard}</td><td>{row.suspended}</td></tr>)}</tbody></table></div>}
      {!marketing&&<button className="button" type="button" onClick={()=>{setDetails(undefined);setList(true)}}>Bu kapsamdaki rezervasyonları gör</button>}
    </ChartFocusDialog>
    {!marketing&&<>
      <ReservationDirectory open={list} query={query} admin={admin} overview={data} onClose={()=>setList(false)} onView={setId}/>
      <ReservationDrawer id={id} query={dates.toString()} onClose={()=>setId(null)} onStudent={setStudent} onBusiness={setPartner} onSaved={()=>setRevision(value=>value+1)}/>
      <StudentProfileDrawer id={student} dateQuery={dates.toString()} onClose={()=>setStudent(null)} onSaved={()=>setRevision(value=>value+1)}/>
      <BusinessDrawer id={partner} query={dates.toString()} onClose={()=>setPartner(null)} onSaved={()=>setRevision(value=>value+1)}/>
    </>}
  </div>
}
