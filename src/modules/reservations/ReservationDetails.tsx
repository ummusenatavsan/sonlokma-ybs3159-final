import { sourceMode } from '../../auth/sourceMode'
import { useState } from 'react'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { EmptyState, ErrorState, SkeletonLoader } from '../../components/ui/Feedback'
import { ChartFocusDialog, DetailDrawer } from '../../components/ui/Modal'
import { PeriodDates, type DateDraft } from '../../components/ui/PeriodControls'
import { reservationStates,reservationTypes,type ReservationState,type ReservationDetail,type ReservationList,type ReservationSummary } from '../../domain/reservations'
import { useDemoQuery } from '../students/useStudentsQuery'
import { cash,date,dateTime } from './ReservationCharts'

const images=import.meta.glob<string>('../../../assets/image/urunler/*.webp',{eager:true,query:'?url',import:'default'})
const state=(value:string)=>Object.hasOwn(reservationStates,value)?reservationStates[value as ReservationState]:value
export function ReservationDirectory({open,query,admin,overview,onClose,onView}:{
  open:boolean;query:string;admin:boolean;overview?:ReservationSummary;onClose:()=>void;onView:(id:string)=>void
}){
  const [page,setPage]=useState(1)
  const [draft,setDraft]=useState({q:'',type:'',status:'',business:'',category:'',sort:'recent'})
  const [filters,setFilters]=useState(draft)
  const [dates,setDates]=useState<DateDraft>()
  const [period,setPeriod]=useState<DateDraft>()
  const params=new URLSearchParams(query)
  const choices=new URLSearchParams(query)
  Object.entries(filters).forEach(([key,value])=>{if(value&&!params.has(key))params.set(key,value)})
  if(period){params.set('preset','custom');params.set('from',period.from);params.set('to',period.to)}
  params.set('page',String(page))
  const {result,retry}=useDemoQuery<ReservationList>(open?'/api/demo/reservations?'+params:null)
  const update=(key:keyof typeof draft,value:string)=>setDraft(previous=>({...previous,[key]:value}))
  const data=result?.data
  return <ChartFocusDialog title="Rezervasyon listesi" open={open} onClose={onClose}>
    <form className="res-form" onSubmit={event=>{event.preventDefault();setFilters(draft);setPage(1)}}>
      <label>Kod veya öğrenci adı<input value={draft.q} maxLength={100} onChange={event=>update('q',event.target.value)}/></label>
      {!choices.has('type')&&<label>Tür<select value={draft.type} onChange={event=>update('type',event.target.value)}><option value="">Tümü</option><option value="standard">Standart</option><option value="suspended">Askıda</option></select></label>}
      {!choices.has('business')&&<label>İşletme<select value={draft.business} onChange={event=>update('business',event.target.value)}><option value="">Tümü</option>{overview?.businesses.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
      {!choices.has('category')&&<label>Kategori<select value={draft.category} onChange={event=>update('category',event.target.value)}><option value="">Tümü</option>{overview?.categories.map(row=><option key={row}>{row}</option>)}</select></label>}
      <label>Durum<select value={draft.status} onChange={event=>update('status',event.target.value)}><option value="">Tümü</option>
        {Object.entries(reservationStates).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>Sıralama<select value={draft.sort} onChange={event=>update('sort',event.target.value)}><option value="recent">En yeni</option><option value="oldest">En eski</option></select></label>
      <button className="button" type="submit">Uygula</button>
      <button className="text-action" type="button" onClick={()=>setDates({from:overview?.from??'2026-01-01',to:overview?.to??'2026-12-24'})}>Özel tarih</button>
      {(period||Object.entries(filters).some(([key,v])=>key!=='sort'&&v)||filters.sort!=='recent')&&<button type="button" className="text-action" onClick={()=>{
        const clear={q:'',type:'',status:'',business:'',category:'',sort:'recent'};setDraft(clear);setFilters(clear);setDates(undefined);setPeriod(undefined);setPage(1)
      }}>Liste filtrelerini temizle</button>}
    </form>
    {dates&&<PeriodDates draft={dates} onChange={setDates} onApply={()=>{setPeriod(dates);setPage(1)}}/>}
    {open&&!result&&<SkeletonLoader label="Rezervasyon listesi yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&(data.rows.length?<>
      <div className="res-scroll"><table className="res-table res-directory"><caption className="sr-only">Yetkili rezervasyonlar</caption>
        <thead><tr><th>Kod</th><th>Tarih</th><th>Öğrenci</th><th>İşletme</th><th>Paket</th><th>Tür</th><th>Durum</th>{admin&&<th>Tutar</th>}<th>Detay</th></tr></thead>
        <tbody>{data.rows.map(row=><tr key={row.id}><th scope="row">{row.code}</th><td>{date(row.date)}</td>
          <td>{row.student}</td><td>{row.business}</td><td>{row.packs}</td><td>{reservationTypes[row.type]}</td>
          <td>{state(row.status)}</td>{admin&&<td>{cash(row.amount??null)}</td>}
          <td><button type="button" className="text-action" aria-label={row.code+' detaylarını gör'} onClick={()=>onView(row.id)}>Detay</button></td></tr>)}</tbody>
      </table></div><nav className="res-pages" aria-label="Rezervasyon sayfaları">
        <button className="button button-secondary" disabled={data.page<=1} type="button" onClick={()=>setPage(data.page-1)}>Önceki</button>
        <span aria-live="polite">{data.page} / {Math.max(1,Math.ceil(data.total/data.size))} · {data.total} rezervasyon</span>
        <button className="button button-secondary" disabled={data.page*data.size>=data.total} type="button" onClick={()=>setPage(data.page+1)}>Sonraki</button>
      </nav>
    </>:<EmptyState title="Bu filtrelerle rezervasyon bulunamadı"/>)}
  </ChartFocusDialog>
}

export function ReservationDrawer({id,query,onClose,onSaved,onStudent,onBusiness}:{
  id:string|null;query:string;onClose:()=>void;onSaved:()=>void;onStudent:(id:string)=>void;onBusiness:(id:string)=>void
}){
  const {result,retry}=useDemoQuery<ReservationDetail>(id?'/api/demo/reservations/'+encodeURIComponent(id)+'?'+query:null)
  const [saved,setSaved]=useState(false)
  return <DetailDrawer title={result?.data?result.data.code+' · Rezervasyon 360°':'Rezervasyon 360°'} open={Boolean(id)}
    onClose={()=>{setSaved(false);onClose()}}>
    {saved&&<p role="status">Durum değişikliği kaydedildi.</p>}
    {id&&!result&&<SkeletonLoader label="Rezervasyon yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {result?.data&&<Profile key={id} data={result.data} onStudent={onStudent} onBusiness={onBusiness} onSaved={()=>{setSaved(true);retry();onSaved()}}/>}
  </DetailDrawer>
}
function Profile({data,onStudent,onBusiness,onSaved}:{data:ReservationDetail;onStudent:(id:string)=>void;onBusiness:(id:string)=>void;onSaved:()=>void}){
  const [tab,setTab]=useState('summary'), [status,setStatus]=useState(sourceMode==='supabase'?'canceled':'delivered'),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
  async function save(){
    setBusy(true);setError('')
    try{
      const result=await fetch('/api/demo/reservations/'+encodeURIComponent(data.id)+'/change',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status,reason,version:data.change?.version}),
      })
      const response=await result.json()
      if(!result.ok)throw new Error(response.error??'İşlem kaydedilemedi.')
      onSaved()
    }catch(error){setError(error instanceof Error?error.message:'İşlem kaydedilemedi.')}finally{setBusy(false)}
  }
  const finance=data.finance
  const tabs=[
    {id:'summary',label:'İşlem özeti',content:<>
      <dl className="res-facts">
        <div><dt>Durum</dt><dd>{state(data.status)}</dd></div>
        <div><dt>Tür</dt><dd>{reservationTypes[data.type]}</dd></div>
        {data.origin&&<div><dt>Kaynak</dt><dd>{data.origin==='website_prototype'?'Web prototipi':'Tarihsel sentetik arşiv'}</dd></div>}
        <div><dt>Öğrenci</dt><dd>{data.studentLink?<button type="button" className="text-action" onClick={()=>onStudent(data.studentLink!)}>{data.student} · Öğrenci 360°</button>:data.student}</dd></div>
        <div><dt>İşletme</dt><dd>{data.businessId?<button type="button" className="text-action" onClick={()=>onBusiness(data.businessId!)}>{data.business} · İşletme 360°</button>:data.business}</dd></div>
        <div><dt>Ayırtma</dt><dd>{dateTime(data.date)}</dd></div>
        {data.plannedPickupAt&&<div><dt>Planlanan teslim</dt><dd>{dateTime(data.plannedPickupAt)}</dd></div>}
        {data.legacySimulatedDeliveryAt&&<div><dt>Eski teslim simülasyonu</dt><dd>{dateTime(data.legacySimulatedDeliveryAt)} · Teyit yok</dd></div>}
        <div><dt>{data.origin==='website_prototype'?'Web teslim kaydı':data.timeline.some(event=>event.actor==='Personel · demo'&&event.status==='delivered')?'Simüle teslim kaydı':'Gerçek teslim'}</dt><dd>{data.deliveredAt?dateTime(data.deliveredAt):'Kayıt yok'}</dd></div>
        <div><dt>Doğrulanmış teslim penceresi</dt><dd>{data.window?dateTime(data.window.from)+' – '+dateTime(data.window.to):'Kanıt yok'}</dd></div>
        {data.campaigns.length>0&&<div><dt>Kampanya</dt><dd>{data.campaigns.join(' · ')}</dd></div>}
      </dl>
      {data.allocation&&<p className="supporting-text">{data.allocation.units} fiziksel tahsis · {data.allocation.republished} yeniden yayın · {data.allocation.legacy} tarihsel uygunluğu doğrulanmamış bağ</p>}
      {data.change&&<form className="res-form res-change" onSubmit={event=>{event.preventDefault();void save()}}>
        <label>Rezervasyon sonucu<select value={status} onChange={event=>setStatus(event.target.value)}>{sourceMode!=='supabase'&&<option value="delivered">Tüm ayırtılan adet teslim edildi</option>}<option value="canceled">İptal edildi</option>{sourceMode!=='supabase'&&<option value="no_show">Teslim alınmadı</option>}</select></label>
        <label>Gerekçe<input required minLength={5} maxLength={240} value={reason} onChange={event=>setReason(event.target.value)}/></label>
        <button type="submit" className="button" disabled={busy}>Sonucu kaydet</button>
        {error&&<p role="alert">{error}</p>}
      </form>}
    </>},
    {id:'packs',label:'Paketler',content:<div className="res-packs">{data.lines.map((line,i)=><article className="card" key={line.name+i}>
      {images['../../../'+line.image]&&<img src={images['../../../'+line.image]} alt={line.name}/>}
      <div><h3>{line.name}</h3><p>{line.contents.join(' · ')}</p><p>{line.ordered} ayırtılan · {line.delivered} fiziksel teslim</p>
        {line.price!==undefined&&<p>{data.origin==='website_prototype'?'Rezervasyon birim fiyatı':'İşlem birim fiyatı'} · {cash(line.price)}</p>}</div></article>)}</div>},
    {id:'timeline',label:'Zaman çizelgesi',content:<ol className="res-timeline">{data.timeline.map((event,i)=><li key={i}>
      <strong>{state(event.status)}</strong><span>{event.date?dateTime(event.date):'Olay tarihi bilinmiyor'}</span>
      {(event.actor||event.reason)&&<small>{[event.actor?.replace(/ · demo$/i,''),event.reason].filter(Boolean).join(' · ')}</small>}
    </li>)}</ol>},
    {id:'support',label:'Destek',content:data.cases.length?<ul className="res-timeline">{data.cases.map((item,i)=><li key={i}><strong>{item.label}</strong><span>{date(item.date)}</span></li>)}</ul>:<EmptyState title="Bu rezervasyonla ilişkili yetkili destek kaydı yok"/>},
  ]
  if(finance)tabs.push({id:'finance',label:'Finans',content:<>
    <dl className="res-facts">{([
      ['İşlem fiyatı',finance.price],[data.origin==='website_prototype'&&data.type==='standard'?'İşletmede ödeme simülasyonu':'Öğrenci ödeme kaydı',finance.paid],['Standart teslim hacmi',finance.gross],
      ['Platform komisyonu',finance.commission],['Hesaplanan işletme payı',finance.share],
      ['Bağlı katkı finansmanı',finance.contribution],['Kayıtlı promosyon indirimi',finance.discount],
    ] as [string,number|null][]).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{cash(value)}</dd></div>)}</dl>
    {finance.compensation.length>0&&<p>Onaylı telafi · {finance.compensation.map(value=>'%'+value).join(' · ')}</p>}
    <p className="supporting-text">Geçerli ücretli standart teslim başına %15 komisyon. Askıda öğrenci fiyatı ve komisyonu 0 TL. Hesaplanan işletme payı için aktarım kaydı sunulmuyor.</p>
  </>})
  return <AccessibleTabs label="Rezervasyon 360° bölümleri" tabs={tabs} activeId={tab} onChange={setTab}/>
}
