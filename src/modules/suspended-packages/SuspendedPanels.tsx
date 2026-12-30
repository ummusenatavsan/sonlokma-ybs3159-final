import { useState } from 'react'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { ErrorState,SkeletonLoader } from '../../components/ui/Feedback'
import { ChartFocusDialog,DetailDrawer } from '../../components/ui/Modal'
import { packageStates,volunteerSegments,type Directory,type PackageRow,type Volunteer } from '../../domain/suspended'
import { useDemoQuery } from '../students/useStudentsQuery'
import { amount,formattedDate } from './SuspendedPackagesPage'

const filterOptions={segment:[['active','Dönemde katkı yapan'],...Object.entries(volunteerSegments)],frequency:[['1','1 katkı'],['2','2 katkı'],['3','3+ katkı']],
  sort:[['recent','Son katkı'],['amount','Katkı tutarı'],['units','Paket adedi'],['name','Ad soyad']],state:Object.entries(packageStates)}
const eventLabels:Record<string,string>={published:'Yayımlandı',republished:'Yeniden yayımlandı',reserved:'Rezerve edildi',
  allocated:'Rezerve edildi',delivered:'Teslim edildi',no_show:'Teslim alınmadı',canceled:'İptal edildi',expired:'Teslim süresi doldu'}
type Kind='volunteers'|'packages'
export function SuspendedDirectory({type,initial,query,onClose,onOpen}:{
 type:Kind;initial:Record<string,string>;query:string;onClose:()=>void;onOpen:(id:string,query:string)=>void
}){
  const [draft,setDraft]=useState(initial),[applied,setApplied]=useState(initial),[page,setPage]=useState(1)
  const p=new URLSearchParams(query)
  for(const [key,value] of Object.entries(applied))if(value)p.set(key,value)
  if(applied.from&&applied.to)p.set('preset','custom')
  p.set('page',String(page))
  const {result,retry}=useDemoQuery<Directory<Volunteer|PackageRow>>('/api/demo/suspended/'+type+'?'+p)
  const data=result?.data
  const open=(id:string)=>onOpen(id,p.toString())
  const field=(key:string,value:string)=>setDraft(old=>({...old,[key]:value}))
  const select=(key:keyof typeof filterOptions,label:string)=><label>{label}<select value={draft[key]??''} onChange={e=>field(key,e.target.value)}>
    <option value="">Tümü</option>{filterOptions[key].map(([id,row])=><option key={id} value={id}>{row}</option>)}</select></label>
  const input=(key:string,label:string,type='text')=><label>{label}<input type={type} value={draft[key]??''} onChange={e=>field(key,e.target.value)}/></label>
  return <ChartFocusDialog open title={type==='volunteers'?'Gönüllü listesi':'Askıda paket kayıtları'} onClose={onClose}>
    <form className="sp-form" onSubmit={e=>{e.preventDefault();setPage(1);setApplied(draft)}}>
      {type==='volunteers'?<>{input('q','Ad veya e-posta')}{select('segment','Yaşam döngüsü')}{select('frequency','Katkı sıklığı')}
        {input('min','En az katkı (TL)','number')}{input('max','En çok katkı (TL)','number')}{input('units','En az paket','number')}
        {input('last','Son katkı başlangıcı','date')}{select('sort','Sıralama')}</>:<>{select('state','Paket durumu')}
        {input('from','Başlangıç','date')}{input('to','Bitiş','date')}</>}
      <div className="sp-controls"><button className="button" type="submit">Filtrele</button>
        <button className="button button-secondary" type="button" onClick={()=>{setDraft({});setApplied({});setPage(1)}}>Temizle</button></div>
    </form>
    {applied.band&&<p>Son katkı · {applied.band} gün</p>}
    {applied.scope&&<p>{applied.scope==='funded'?'Dönemde finanse edilen paketler':'Dönemde teslim edilen paketler'}</p>}
    {!result&&<SkeletonLoader label="Kayıtlar yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&!data.total&&<p role="status">Bu kapsamda kayıt bulunamadı.</p>}
    {data&&data.total>0&&<>
      <div className="sp-scroll"><table><caption className="sr-only">{type==='volunteers'?'Gönüllüler':'Askıda paketler'}</caption>
        <thead><tr>{(type==='volunteers'?['Gönüllü','Yaşam döngüsü','Katkı','Paket','Son katkı']:['Paket','İşletme','Durum','Teslim']).map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.rows.map(row=>'email' in row?<tr key={row.id}><th scope="row"><button className="text-action" type="button" onClick={()=>open(row.id)}>{row.name}</button></th>
          <td>{volunteerSegments[row.segment]}</td><td>{amount(row.amount,true)}</td><td>{row.units}</td><td>{formattedDate(row.last)}</td>
        </tr>:<tr key={row.id}><th scope="row"><button className="text-action" type="button" onClick={()=>open(row.id)}>{row.name} · {row.id.slice(0,6)}</button></th>
          <td>{row.business}</td><td>{packageStates[row.state]}</td><td>{formattedDate(row.deliveredAt)}</td></tr>)}</tbody>
      </table></div>
      <nav className="sp-controls" aria-label="Kayıt sayfası">
        <button className="button button-secondary" type="button" disabled={data.page===1} onClick={()=>setPage(data.page-1)}>Önceki</button>
        <span>{data.page} / {Math.ceil(data.total/data.size)} · {data.total} kayıt</span>
        <button className="button button-secondary" type="button" disabled={data.page*data.size>=data.total} onClick={()=>setPage(data.page+1)}>Sonraki</button>
      </nav>
    </>}
  </ChartFocusDialog>
}

function VolunteerProfile({row}:{row:Volunteer}){
  const [tab,setTab]=useState('summary')
  const maximum=Math.max(1,...row.history.map(point=>point.amount))
  const records=<div className="sp-scroll"><table><caption>Seçili dönemdeki katkılar</caption><thead><tr>
    {['Tarih','Paket ve işletme','Katkı','Paket durumu','Teslim'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{row.history.map(gift=><tr key={gift.id}><th scope="row">{formattedDate(gift.date)}</th>
      <td>{gift.package}<br/>{gift.business}</td><td>{amount(gift.amount,true)}</td><td>{gift.states.map(state=>packageStates[state]).join(', ')}</td>
      <td>{gift.delivered} / {gift.units}</td></tr>)}</tbody></table>{!row.history.length&&<p>Seçili dönemde katkı yok.</p>}</div>
  const tabs=[
    {id:'summary',label:'Profil özeti',content:<dl className="sp-facts">{[
      ['Ad soyad',row.name],['E-posta',row.email],['Kayıt',formattedDate(row.created)],
      ['Doğrulama',row.verified==='verified'?'Doğrulandı':row.verified==='pending'?'Bekliyor':'Kanıt yok'],
      ['Yaşam döngüsü',volunteerSegments[row.segment]]
    ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>},
    {id:'contribution',label:'Katkı özeti',content:<dl className="sp-facts">{[
      ['Dönem katkısı',amount(row.amount,true)],['Finanse edilen paket',row.units],['Bu katkılardan teslim edilen',row.delivered],
      ['İlk katkı',formattedDate(row.first)],['Son katkı',formattedDate(row.last)],['Dönem sıklığı',row.frequency]
    ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>},
    {id:'history',label:'Katkı geçmişi',content:records},
    {id:'impact',label:'Sosyal etki',content:<><p>{row.delivered} paket teslim edildi · {Math.max(0,row.frequency-1)} dönem içi tekrarlanan katkı</p>
      <ul className="sp-mini">{row.history.map(point=><li key={point.id}><span>{formattedDate(point.date)} · {amount(point.amount,true)}</span>
        <meter value={point.amount} max={maximum} aria-label={formattedDate(point.date)+' katkı tutarı'}/></li>)}</ul></>},
  ]
  return <AccessibleTabs label="Gönüllü profili" tabs={tabs} activeId={tab} onChange={setTab}/>
}
function PublishPackage({row,onSaved}:{row:PackageRow;onSaved:()=>void}){
  const [pickupWindow,setWindow]=useState(''),[reason,setReason]=useState('')
  const [foodSafe,setFoodSafe]=useState(false),[available,setAvailable]=useState(false)
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [requestId]=useState(()=>crypto.randomUUID())
  return <form className="sp-facts" onSubmit={async event=>{
    event.preventDefault();setBusy(true);setError('')
    try{
      const response=await fetch('/api/demo/suspended/packages/'+row.id+'/publish',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({requestId,pickupWindow,reason,foodSafe,available}),
      })
      if(!response.ok)throw Error((await response.json()).error??'Yayın işlemi tamamlanamadı.')
      onSaved()
    }catch(cause){setError(cause instanceof Error?cause.message:'Yayın işlemi tamamlanamadı.')}
    finally{setBusy(false)}
  }}>
    <label>Teslim aralığı<select required value={pickupWindow} onChange={event=>setWindow(event.target.value)}>
      <option value="">Seçin</option>{row.publicationWindows?.map(window=><option key={window.id} value={window.id}>
        {formattedDate(window.startsAt)} – {formattedDate(window.endsAt)}</option>)}</select></label>
    <label><input type="checkbox" checked={foodSafe} onChange={event=>setFoodSafe(event.target.checked)}/> Gıda güvenliği kontrol edildi</label>
    <label><input type="checkbox" checked={available} onChange={event=>setAvailable(event.target.checked)}/> Paket teslim için müsait</label>
    <label>Gerekçe<input required minLength={5} maxLength={240} value={reason} onChange={event=>setReason(event.target.value)}/></label>
    <button className="button" type="submit" disabled={busy||!pickupWindow||!foodSafe||!available}>
      {row.state==='no_show'?'Yeniden yayımla':'Yayımla'}</button>
    {error&&<ErrorState message={error}/>}
  </form>
}
export function SuspendedDetail({detail,onClose}:{detail?:{type:Kind;id:string;query:string};onClose:()=>void}){
  const {result,retry}=useDemoQuery<Volunteer|PackageRow>(detail?'/api/demo/suspended/'+detail.type+'/'+detail.id+'?'+detail.query:null)
  const row=result?.data
  return <DetailDrawer open={Boolean(detail)} title={row?row.name+(('email' in row)?' · Gönüllü 360°':' · Paket ayrıntısı'):'Askıda Paket'} onClose={onClose}>
    {detail&&!result&&<SkeletonLoader label="Ayrıntı yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {row&&('email' in row?<VolunteerProfile key={row.id} row={row}/>:<>
      <dl className="sp-facts"><div><dt>İşletme</dt><dd>{row.business}</dd></div><div><dt>Durum</dt><dd>{packageStates[row.state]}</dd></div>
        <div><dt>Öğrenci fiyatı</dt><dd>0 TL</dd></div><div><dt>Teslim</dt><dd>{formattedDate(row.deliveredAt)}</dd></div></dl>
      <h3>Durum geçmişi</h3><ol>{row.events?.map((event,index)=><li key={index}>{formattedDate(event.date)} · {eventLabels[event.kind]??event.kind}</li>)}</ol>
      {Boolean(row.publicationWindows?.length)&&<PublishPackage key={row.id} row={row} onSaved={retry}/>}
    </>)}
  </DetailDrawer>
}
