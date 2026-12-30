import { useState,type FormEvent } from 'react'
import { useDemoSession } from '../../auth/DemoSession'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { ChartFocusDialog,DetailDrawer } from '../../components/ui/Modal'
import { ErrorState,SkeletonLoader,StatusIndicator } from '../../components/ui/Feedback'
import { priorities,slaStates,ticketStates,queueScopes,type SupportOverview,type TicketDetail,type TicketList } from '../../domain/support'
import { useDemoQuery } from '../students/useStudentsQuery'
import { StudentProfileDrawer } from '../students/StudentDetails'
import { BusinessDrawer } from '../businesses/BusinessDetails'
import { ReservationDrawer } from '../reservations/ReservationDetails'

const dateTime=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'})
const stamp=(value:string|null)=>value?dateTime.format(new Date(value)):'—'
const hours=(value:number|null)=>value===null?'Ölçüm yok':new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1}).format(value)+' sa.'
const labeled=(value:string|undefined)=>value?
  ({...ticketStates,pending:'Onay veya inceleme bekliyor',verified:'Doğrulandı',unverified:'Doğrulanmadı',
    approved:'Kupon önerisi onaylandı',rejected:'Reddedildi',changes:'Düzenleme gerekli',none:'Öneri yok'} as Record<string,string>)[value]??value:'—'
const actions:Record<string,string>={respond:'Yanıtı kaydet',assign:'Personel ata',transition:'Durumu değiştir',
  'review-complaint':'Şikâyeti değerlendir','propose-compensation':'Telafi öner','decide-compensation':'Telafi kararı ver'}
const categoryNames:Record<string,string>={missing_item:'Eksik ürün',late_pickup:'Geç teslim',package_canceled:'İşletme kaynaklı iptal',
  freshness:'Tazelik ve kalite',contribution_info:'Katkı bilgisi',reservation_question:'Rezervasyon sorusu'}
const titleCategory=(id:string)=>categoryNames[id]??id
type Filters=SupportOverview['filters']
type Attachment={type:'student'|'business'|'reservation';id:string}
const emptyFilters={status:'',priority:'',category:'',staff:'',business:'',sla:'',scope:'',rating:'',q:'',from:'',to:''}

export function Queue({initial,filters,query,onClose,onOpen}:{
  initial:Record<string,string>|null;filters:Filters;query:string;onClose:()=>void;onOpen:(id:string,query:string)=>void
}){
  const [page,setPage]=useState(1),[board,setBoard]=useState(false)
  const [draft,setDraft]=useState({...emptyFilters,...initial})
  const [applied,setApplied]=useState(draft)
  const params=new URLSearchParams(query)
  for(const [key,value] of Object.entries(applied))if(value)params.set(key,value)
  if(applied.from&&applied.to)params.set('preset','custom')
  params.set('page',String(page))
  const {result,retry}=useDemoQuery<TicketList>(initial?'/api/demo/support/tickets?'+params:null)
  const data=result?.data
  const filterLabels:Record<string,string>={...ticketStates,...priorities,...slaStates,...queueScopes,
    ...Object.fromEntries(filters.staff.map(row=>[row.id,row.name])),...Object.fromEntries(filters.businesses.map(row=>[row.id,row.name]))}
  function openTicket(id:string){
    const date=new URLSearchParams({preset:params.get('preset')??'all'})
    if(date.get('preset')==='custom')for(const key of ['from','to'])date.set(key,params.get(key)??'')
    onOpen(id,date.toString())
  }
  const select=(key:keyof typeof draft,title:string,options:[string,string][])=><label>{title}<select value={draft[key]}
    onChange={event=>setDraft(previous=>({...previous,[key]:event.target.value}))}><option value="">Tümü</option>
    {options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  return <ChartFocusDialog title="Destek kuyruğu" open={Boolean(initial)} onClose={onClose}>
    <form className="support-form" onSubmit={event=>{event.preventDefault();setApplied(draft);setPage(1)}}>
      <label>Talep kodu<input value={draft.q} maxLength={40} onChange={event=>setDraft(previous=>({...previous,q:event.target.value}))}/></label>
      {select('status','Durum',Object.entries(ticketStates))}
      {select('priority','Öncelik',Object.entries(priorities))}
      {select('category','Kategori',filters.categories.map(row=>[row,titleCategory(row)]))}
      {filters.staff.length>0&&select('staff','Sorumlu',filters.staff.map(row=>[row.id,row.name]))}
      {select('sla','SLA durumu',Object.entries(slaStates))}
      {select('business','İşletme',filters.businesses.map(row=>[row.id,row.name]))}
      <label>Başlangıç<input type="date" required={Boolean(draft.to)} max={draft.to||undefined} value={draft.from} onChange={event=>setDraft(previous=>({...previous,from:event.target.value}))}/></label>
      <label>Bitiş<input type="date" required={Boolean(draft.from)} min={draft.from||undefined} value={draft.to} onChange={event=>setDraft(previous=>({...previous,to:event.target.value}))}/></label>
      <div className="support-actions"><button className="button" type="submit">Filtrele</button>
        <button className="button button-secondary" type="button" onClick={()=>{setDraft(emptyFilters);setApplied(emptyFilters);setPage(1)}}>Filtreleri temizle</button></div>
    </form>
    {Object.values(applied).some(Boolean)&&<ul className="support-filter-tags" aria-label="Aktif filtreler">{Object.entries(applied).filter(([,value])=>value)
      .map(([key,value])=><li key={key}>{key==='rating'?value+' yıldız':filterLabels[value]??titleCategory(value)}</li>)}</ul>}
    <div className="support-actions" aria-label="Kuyruk görünümü">
      <button className="button button-secondary" type="button" aria-pressed={!board} onClick={()=>setBoard(false)}>Tablo</button>
      <button className="button button-secondary" type="button" aria-pressed={board} onClick={()=>setBoard(true)}>Kanban</button>
    </div>
    {initial&&!result&&<SkeletonLoader label="Yetkili talepler yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&!data.total&&<div className="support-empty" role="status"><strong>Bu filtrelerle talep bulunamadı.</strong><p>Daha geniş bir tarih aralığı seçin veya filtreleri temizleyin.</p></div>}
    {data&&data.total>0&&<>
      {board?<div className="support-board">{Object.entries(ticketStates).map(([id,label])=><section key={id}><h3>{label} · {data.counts[id as keyof typeof ticketStates]}</h3>
        {data.rows.filter(row=>row.status===id).map(row=><button key={row.id} type="button" className="support-ticket" data-attention={row.priority==='urgent'||row.sla==='overdue'} onClick={()=>openTicket(row.id)}>
          <strong>{row.code} · {priorities[row.priority]}</strong><span>{row.category}</span>
          <small>{row.owner??'Atanmamış'} · {stamp(row.opened)}</small><small>{slaStates[row.sla]}</small>
        </button>)}</section>)}</div>:<div className="support-scroll"><table className="support-table">
        <caption className="sr-only">Yetkili destek talepleri</caption>
        <thead><tr>{['Talep','Öncelik','Durum','Sorumlu','Açılış','SLA',...(applied.rating?['Değerlendirme']:[])].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.rows.map(row=><tr key={row.id}><th scope="row"><button className="text-action" type="button" onClick={()=>openTicket(row.id)}>{row.code}</button>
          <div>{row.category}</div></th><td data-attention={row.priority==='urgent'}>{priorities[row.priority]}</td><td>{ticketStates[row.status]}</td>
          <td>{row.owner??'Atanmamış'}</td><td>{stamp(row.opened)}</td><td data-attention={row.sla==='overdue'}>{slaStates[row.sla]}</td>
          {applied.rating&&<td>{row.rating?.score} / 5 · {stamp(row.rating?.date??null)}</td>}</tr>)}</tbody>
      </table></div>}
      <nav className="support-actions" aria-label="Kuyruk sayfası">
        <button className="button button-secondary" type="button" disabled={data.page===1} onClick={()=>setPage(data.page-1)}>Önceki</button>
        <span>{data.page} / {Math.ceil(data.total/data.size)} · {data.total} talep</span>
        <button className="button button-secondary" type="button" disabled={data.page*data.size>=data.total} onClick={()=>setPage(data.page+1)}>Sonraki</button>
      </nav>
    </>}
  </ChartFocusDialog>
}

export function SupportDrawer({id,query,staff,onClose,onChange}:{
  id:string|null;query:string;staff:Filters['staff'];onClose:()=>void;onChange:()=>void
}){
  const [related,setRelated]=useState<Attachment|null>(null)
  const [saved,setSaved]=useState<string|null>(null)
  const {result,retry}=useDemoQuery<TicketDetail>(id?'/api/demo/support/tickets/'+id+'?'+query:null)
  const data=result?.data
  const back=()=>setRelated(null)
  return <>
    <DetailDrawer title={data?data.code+' · Destek 360°':'Destek 360°'} open={Boolean(id)&&!related} onClose={onClose}>
      {id&&!result&&<SkeletonLoader label="Talep yükleniyor"/>}
      {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
      {id&&saved===id&&<p className="support-success" role="status">İşlem kaydedildi.</p>}
      {data&&<Profile key={data.id+':'+data.version} data={data} staff={staff} onChange={()=>{setSaved(data.id);onChange()}} onRelated={setRelated}/>}
    </DetailDrawer>
    <StudentProfileDrawer id={related?.type==='student'?related.id:null} dateQuery={query} onClose={back} onSaved={onChange}/>
    <BusinessDrawer id={related?.type==='business'?related.id:null} query={query} onClose={back} onSaved={onChange}/>
    <ReservationDrawer id={related?.type==='reservation'?related.id:null} query={query} onClose={back} onSaved={onChange}
      onStudent={id=>setRelated({type:'student',id})} onBusiness={id=>setRelated({type:'business',id})}/>
  </>
}

function Profile({data,staff,onChange,onRelated}:{
  data:TicketDetail;staff:Filters['staff'];onChange:()=>void;onRelated:(attachment:Attachment)=>void
}){
  const {session}=useDemoSession()
  const scoped=session?.sunum&&session.role==='SUPPORT'
  const [tab,setTab]=useState('summary'),[action,setAction]=useState(''),[reason,setReason]=useState(''),[decision,setDecision]=useState('')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  function start(next:string){setAction(next);setReason('');setDecision('');setError('')}
  async function save(event:FormEvent){
    event.preventDefault();setBusy(true);setError('')
    try{
      const response=await fetch('/api/demo/support/tickets/'+data.id+'/'+action,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({version:data.version,reason,message:reason,decision,reservation:data.reservation?.id})
      })
      if(!response.ok)throw Error((await response.json()).error??'Destek işlemi tamamlanamadı.')
      setAction('');onChange()
    }catch(error){setError(error instanceof Error?error.message:'Destek işlemi tamamlanamadı.')}
    finally{setBusy(false)}
  }
  const actionButton=(key:string)=>data.actions.includes(key)&&<button className="button button-secondary" type="button"
    aria-pressed={action===key} onClick={()=>start(key)}>{actions[key]}</button>
  const options:[string,string][]=action==='assign'?staff.filter(row=>row.id!==data.ownerId).map(row=>[row.id,row.name]):
    action==='transition'?data.transitions.map(value=>[value,ticketStates[value]]):
    action==='review-complaint'?[['verified','Doğrula'],['unverified','Doğrulanmadı']]:
    action==='decide-compensation'?[['approved','Onayla'],['rejected','Reddet'],['changes','Düzenleme iste']]:[]
  const tabs=[
    {id:'summary',label:'Talep Özeti',content:<>
      <div className="support-actions"><StatusIndicator tone="info" label={ticketStates[data.status]}/><StatusIndicator tone={data.priority==='urgent'?'warning':'neutral'} label={priorities[data.priority]}/></div>
      <dl className="support-facts">{[
        ['Kategori',data.category],['Sorumlu',data.owner??'Atanmamış'],['Açılış',stamp(data.opened)],['İlk yanıt hedefi',stamp(data.due)],
        ['İlk insan yanıtı',stamp(data.first)],['İlk yanıt süresi',hours(data.replyHours)],['SLA',slaStates[data.sla]],
        ['Çözüm',stamp(data.resolved)],['Çözüm süresi',hours(data.resolveHours)]
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="support-actions">{actionButton('transition')}{actionButton('assign')}</div></>},
    {id:'messages',label:'Mesajlar',content:<>{data.messages.length?<ol className="support-timeline">{data.messages.map(row=><li key={row.id}>
      <strong>{row.actor}</strong><time dateTime={row.date}>{stamp(row.date)}</time><p>{row.text}</p></li>)}</ol>:<p>Kaydedilmiş mesaj bulunamadı.</p>}{actionButton('respond')}</>},
    {id:'history',label:'Zaman Çizelgesi',content:<ol className="support-timeline">{data.history.map(row=><li key={row.id}>
      <strong>{row.label} · {row.actor}</strong><time dateTime={row.date}>{stamp(row.date)}</time>
      <p>{[row.previous,row.next].filter(value=>value&&value.length<30).map(labeled).join(' → ')} {row.reason}</p></li>)}</ol>},
    {id:'complaint',label:'Şikâyet İncelemesi',content:data.complaint?<><p><strong>{data.complaint.label}</strong> · {labeled(data.complaint.status)}</p>
      <p>Güven puanı etkisi {data.complaint.drop} · %{data.complaint.percent} telafi</p>
      {data.complaint.reason&&<p>{data.complaint.reason}</p>}{actionButton('review-complaint')}</>:<p>Bu kategoride şikâyet inceleme kuralı yok.</p>},
    {id:'compensation',label:'Telafi',content:<>
      {data.compensation?<><p><strong>{labeled(data.compensation.status)}</strong> · %{data.compensation.percent}</p>
        {data.compensation.status==='approved'&&<p>Öğrenci hesabına kupon aktarımı bağlı değil.</p>}
        {data.compensation.amount!==null&&<p>{new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(data.compensation.amount/100)} kupon önerisi</p>}
        {data.compensation.reason&&<p>{data.compensation.reason}</p>}</>:<p>Telafi kaydı yok.</p>}
      <div className="support-actions">{actionButton('propose-compensation')}{actionButton('decide-compensation')}</div></>},
    {id:'related',label:'İlgili Kayıtlar',content:<div className="support-actions">
      {data.student&&<button className="button button-secondary" type="button" onClick={()=>onRelated({type:'student',id:data.student!.id})}>{data.student.name} · Öğrenci 360°</button>}
      {data.business&&<button className="button button-secondary" type="button" onClick={()=>onRelated({type:'business',id:data.business!.id})}>{data.business.name} · İşletme 360°</button>}
      {data.reservation&&(scoped?<dl className="support-facts">
        <div><dt>Rezervasyon</dt><dd>{data.reservation.id.slice(0,8)}</dd></div>
        <div><dt>Tür</dt><dd>{data.reservation.kind==='suspended'?'Askıda paket':'Standart'}</dd></div>
        <div><dt>Oluşturulma</dt><dd>{stamp(data.reservation.bookedAt??null)}</dd></div>
        <div><dt>Durum</dt><dd>{{delivered:'Teslim edildi',canceled:'İptal edildi',no_show:'Teslim alınmadı',reserved:'Ayrılmış'}[data.reservation.status as 'delivered']??'Ölçüm yok'}</dd></div>
      </dl>:<button className="button button-secondary" type="button" onClick={()=>onRelated({type:'reservation',id:data.reservation!.id})}>Rezervasyon 360°</button>)}
      {data.volunteer&&<p>{data.volunteer.name}</p>}
    </div>},
  ]
  return <>
    <AccessibleTabs label="Destek 360° bölümleri" tabs={scoped?tabs.filter(item=>item.id==='summary'||item.id==='history'||item.id==='related'):tabs} activeId={tab} onChange={value=>{setTab(value);start('')}}/>
    {action&&<form className="support-edit" onSubmit={save}>
      <h3>{actions[action]}</h3>
      {options.length>0&&<label>{action==='assign'?'Destek personeli':'Karar'}<select required value={decision} onChange={event=>setDecision(event.target.value)}>
        <option value="">Seçin</option>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
      {action==='propose-compensation'&&<p>İlişkili rezervasyon · {data.reservation?.id.slice(0,8)}</p>}
      <label>{action==='respond'?'Destek yanıtı':'Gerekçe'}<textarea required minLength={5} maxLength={action==='respond'?900:240}
        rows={3} value={reason} onChange={event=>setReason(event.target.value)}/></label>
      {error&&<ErrorState message={error}/>}
      <div className="support-actions"><button className="button" type="submit" disabled={busy}>{busy?'Kaydediliyor…':'Kaydet'}</button>
        <button className="button button-secondary" type="button" disabled={busy} onClick={()=>start('')}>Vazgeç</button></div>
    </form>}
  </>
}
