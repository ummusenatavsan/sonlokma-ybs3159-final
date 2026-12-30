import { useEffect,useState } from 'react'
import { Eye,PackageCheck,UsersRound } from 'lucide-react'
import { KPICard } from '../../components/ui/KPICard'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { ChartFocusDialog,DetailDrawer } from '../../components/ui/Modal'
import { ErrorState,SkeletonLoader } from '../../components/ui/Feedback'
import { badges,lifeLabels } from '../../domain/students'
import { campaignStates,campaignTypes,channels,emptyPlan,goals,type AudiencePreview,type AudienceRules,type CampaignDetail,type CampaignList,type CampaignOverview,type CampaignPoint,type Plan } from '../../domain/marketing'
import { useDemoQuery } from '../students/useStudentsQuery'
import { channelName,format,Funnel,marketDate } from './MarketingCharts'
import { segments } from '../../domain/analytics'
import { sourceMode } from '../../auth/sourceMode'

async function post<T>(path:string,body:object,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/demo/marketing'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  const data=await res.json()
  if(!res.ok)throw new Error(data.error??'Kampanya işlemi tamamlanamadı.')
  return data as T
}
export function AudienceControls({rules,update,categories}:{rules:AudienceRules;update:(rules:AudienceRules)=>void;categories:string[]}){
  const select=(key:keyof AudienceRules,label:string,options:readonly (readonly [string,string])[])=><label key={key}>{label}<select value={rules[key]} onChange={e=>update({...rules,[key]:e.target.value})}>
    <option value="">Tümü</option>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  return <div className="market-form">
    {rules.union&&<div><p>Senaryodan aktarılan birleşik kitle · {rules.union.split(',').map(value=>
      value.startsWith('rfm:')?segments[value.slice(4) as keyof typeof segments]:lifeLabels[value as keyof typeof lifeLabels]).join(' · ')}</p>
      <button className="text-action" type="button" onClick={()=>update({...rules,union:''})}>Kitle birleşimini temizle</button></div>}
    {select('rfm','RFM segmenti · güncel kaynak kapsamı',Object.entries(segments))}
    {select('badge','Öğrenci rozeti',badges.map(row=>[row.id,row.label]))}
    {select('life','Yaşam döngüsü',Object.entries(lifeLabels))}
    {select('frequency','En az ücretli teslim',['1','2','3','5'].map(id=>[id,id]))}
    {select('category','Paket kategorisi',categories.map(id=>[id,id]))}
    {select('paid','Ücretli teslim geçmişi',[['yes','Var'],['no','Yok']])}
    {select('repeat','Tekrar satın alma',[['yes','Var'],['no','Yok']])}
    <label>Son teslim · en az gün<input type="number" min="0" max="366" value={rules.minDays} onChange={e=>update({...rules,minDays:e.target.value})}/></label>
    <label>Son teslim · en çok gün<input type="number" min="0" max="366" value={rules.maxDays} onChange={e=>update({...rules,maxDays:e.target.value})}/></label>
  </div>
}
function usePreview(channel:string,rules:AudienceRules,enabled:boolean){
  const [state,setState]=useState<{key:string;data?:AudiencePreview;error?:string}>()
  const key=JSON.stringify({channel,rules})
  useEffect(()=>{
    if(!enabled)return
    const ctrl=new AbortController()
    const timer=window.setTimeout(()=>{
      void post<AudiencePreview>('/audience-preview',JSON.parse(key),ctrl.signal).then(data=>{
        if(!ctrl.signal.aborted)setState({key,data})
      }).catch(error=>{if(!ctrl.signal.aborted)setState({key,error:error.message})})
    },130)
    return ()=>{window.clearTimeout(timer);ctrl.abort()}
  },[key,enabled])
  return state?.key===key?state:undefined
}
function Preview({data}:{data:AudiencePreview}){
  const [focused,setFocused]=useState('')
  const groups=[{name:'Rozet',rows:data.badges},{name:'Yaşam döngüsü',rows:data.life}]
  return <><div className="market-preview market-kpis" aria-label="Hedef kitle özeti">
    <KPICard label="Eşleşen" icon={UsersRound} value={data.matched}/>
    <KPICard label="Kanal izinli" icon={Eye} value={data.eligible}/>
    <KPICard label="Hariç kalan" icon={PackageCheck} value={data.excluded}/>
  </div>
  <progress className="market-coverage" aria-label={data.eligible+' / '+data.matched+' öğrenci kanal izinli'} value={data.eligible} max={data.matched||1}/>
  <div className="market-distributions">{groups.map(({name,rows})=><section key={name}><h3>{name}</h3>
    <div className="market-mini">{rows.map(row=><button className="button button-secondary" key={row.label} type="button" aria-pressed={focused===row.label}
      onClick={()=>setFocused(current=>current===row.label?'':row.label)}
      title={row.count+' / '+data.eligible+' izinli öğrenci'}><span>{row.label}</span><strong>{row.count}</strong>
      <meter aria-label={row.label+' payı'} value={row.count} max={data.eligible||1}/>
      {focused===row.label&&<small>{data.eligible?format(row.count/data.eligible,'percent'):'Ölçüm yok'} · izinli kitle payı</small>}</button>)}</div>
    </section>)}</div></>
}
export function AudienceBuilder({categories,initial,onPlan}:{categories:string[];initial:{rules:AudienceRules;channel:string};onPlan:(rules:AudienceRules,channel:string)=>void}){
  const [rules,setRules]=useState<AudienceRules>(initial.rules)
  const [channel,setChannel]=useState<string>(initial.channel)
  const preview=usePreview(channel,rules,true)
  return <><label className="market-select">İzin kanalı<select value={channel} onChange={e=>setChannel(e.target.value)}>
    {channels.map(row=><option key={row} value={row}>{channelName(row)}</option>)}</select></label>
    <AudienceControls rules={rules} update={setRules} categories={categories}/>
    {!preview&&<SkeletonLoader label="İzinli kitle hesaplanıyor"/>}
    {preview?.error&&<ErrorState message={preview.error}/>}
    {preview?.data&&<Preview data={preview.data}/>}
    <button className="button" type="button" disabled={!preview?.data} onClick={()=>onPlan(rules,channel)}>Bu kitleyle kampanya oluştur</button>
  </>
}
export function Wizard({initial,edit,overview,onClose,onSaved}:{initial:Plan;edit?:CampaignDetail;overview:CampaignOverview;onClose:()=>void;onSaved:(id:string)=>void}){
  const [plan,setPlan]=useState(initial)
  const [step,setStep]=useState(1),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [id]=useState(()=>edit?.id??crypto.randomUUID())
  const connected=sourceMode==='supabase'
  const preview=usePreview(plan.channel,plan.rules,step>=2&&!connected)
  const set=<K extends keyof Plan>(key:K,value:Plan[K])=>setPlan(old=>({...old,[key]:value}))
  async function save(submit:boolean){
    setBusy(true);setError('')
    try{
      const result=await post<{id:string}>(edit?'/campaigns/'+id+'/edit':'/campaigns',{id,plan,version:edit?.version,submit})
      onSaved(result.id)
    }catch(error){setError(error instanceof Error?error.message:'Taslak kaydedilemedi.')}finally{setBusy(false)}
  }
  const phases=['Kampanya hedefi','Hedef kitle','Kampanya planı','Önizleme','Kayıt ve onay']
  const conditions=[
    segments[plan.rules.rfm as keyof typeof segments],
    plan.rules.badge&&badges.find(row=>row.id===plan.rules.badge)?.label,lifeLabels[plan.rules.life as keyof typeof lifeLabels],
    plan.rules.category,plan.rules.frequency&&'En az '+plan.rules.frequency+' teslim',
    plan.rules.paid&&(plan.rules.paid==='yes'?'Ücretli teslimi var':'Ücretli teslimi yok'),
    plan.rules.repeat&&(plan.rules.repeat==='yes'?'Tekrar satın almış':'Tekrar satın almamış'),
    plan.rules.minDays&&'En az '+plan.rules.minDays+' gün',plan.rules.maxDays&&'En çok '+plan.rules.maxDays+' gün',
  ].filter(Boolean)
  return <DetailDrawer open title={edit?'Kampanya taslağını düzenle':'Yeni Kampanya Oluştur'} onClose={onClose}>
    <ol className="market-progress" aria-label="Kampanya oluşturma adımları">{phases.map((phase,index)=><li key={phase}
      aria-current={index+1===step?'step':undefined} data-done={index+1<step}><span>{index+1}</span><small>{phase}</small></li>)}</ol>
    <form className="market-wizard" onSubmit={event=>{
      event.preventDefault()
      if(!connected&&(step===2||step===4)&&!preview?.data)return
      if((step===1&&plan.name.trim().length<3)||(step===3&&(plan.message.trim().length<5||
        Date.parse(plan.to)-Date.parse(plan.from)>180*86400000))){
        setError('Kampanya adı, açıklama ve en fazla 180 günlük dönemi kontrol edin.');return
      }
      setError('');setStep(current=>Math.min(5,current+1))
    }}>
      {step===1&&<div className="market-form">
        <label>Kampanya adı<input required minLength={3} maxLength={90} value={plan.name} onChange={e=>set('name',e.target.value)}/></label>
        <label>Amaç<select required value={plan.goal} onChange={e=>set('goal',e.target.value)}><option value="">Seçin</option>{goals.map(row=><option key={row}>{row}</option>)}</select></label>
        <label>Kampanya türü<select required value={plan.type} onChange={e=>set('type',e.target.value)}><option value="">Seçin</option>{campaignTypes.map(row=><option key={row}>{row}</option>)}</select></label>
      </div>}
      {step>=2&&step<=3&&<label className="market-select">İzin kanalı<select value={plan.channel} onChange={e=>set('channel',e.target.value)}>
        {channels.map(row=><option key={row} value={row}>{channelName(row)}</option>)}</select></label>}
      {step===2&&<AudienceControls rules={plan.rules} update={value=>set('rules',value)} categories={overview.categories}/>}
      {step===3&&<div className="market-form">
        <label>Başlangıç<input required type="date" min={overview.planEarliest} value={plan.from} onChange={e=>set('from',e.target.value)}/></label>
        <label>Bitiş<input required type="date" min={plan.from||overview.planEarliest} value={plan.to} onChange={e=>set('to',e.target.value)}/></label>
        <label>Planlanan bütçe (TL)<input required type="number" min="0" max="9999999" step=".01" value={plan.budget} onChange={e=>set('budget',e.target.value)}/></label>
        <label>Promosyon referansı<select value={plan.promotion} onChange={e=>set('promotion',e.target.value)}>
          <option value="">Yok</option>{overview.promotions.filter(row=>row.from<=plan.from&&row.to>=plan.to).map(row=><option key={row.id} value={row.id}>{row.code}</option>)}</select></label>
        <label className="market-message">Mesaj veya açıklama<textarea required minLength={5} maxLength={700} value={plan.message} onChange={e=>set('message',e.target.value)}/></label>
      </div>}
      {step>=4&&<div className="market-plan"><h3>{plan.name}</h3><p>{plan.goal} · {plan.type} · {channelName(plan.channel)}</p>
        <p>{marketDate(plan.from)} – {marketDate(plan.to)} · {format(Number(plan.budget)*100,'money')} plan</p><p>{plan.message}</p>
        <p>Kitle koşulları · {conditions.length?conditions.join(' · '):'Kanal izni olan tüm öğrenciler'}</p>
        {plan.promotion&&<p>Promosyon · {overview.promotions.find(row=>row.id===plan.promotion)?.code}</p>}</div>}
      {(step===2||step>=4)&&(connected?<p className="supporting-text">Kanal izni, onaya gönderirken yeniden kontrol edilir.</p>:
        !preview?<SkeletonLoader label="Kitle hesaplanıyor"/>:preview.data?<Preview data={preview.data}/>:<ErrorState message={preview.error??'İzin ölçümü yok.'}/>)}
      {error&&<ErrorState message={error}/>}
      <div className="market-actions">
        {step>1&&<button type="button" className="button button-secondary" disabled={busy} onClick={()=>setStep(current=>current-1)}>Geri</button>}
        {step<5?<button className="button" type="submit" disabled={!connected&&(step===2||step===4)&&!preview?.data}>İleri</button>:<>
          <button className="button button-secondary" type="button" disabled={busy} onClick={()=>void save(false)}>{edit?'Değişikliği kaydet':'Taslağı kaydet'}</button>
          {!edit&&<button type="button" className="button" disabled={busy||(connected?
            Object.values(plan.rules).some(Boolean):!preview?.data?.eligible)} onClick={()=>void save(true)}>Onaya gönder</button>}
        </>}
      </div>
    </form>
  </DetailDrawer>
}
export function CampaignTable({rows,onOpen}:{rows:CampaignPoint[];onOpen:(id:string)=>void}){
  return <div className="market-scroll"><table className="market-table"><caption className="sr-only">Kampanya kayıtları</caption>
    <thead><tr><th>Ad</th><th>Durum</th><th>Dönem</th><th>Kanal</th><th>Hedef kitle</th><th>Dönüşüm</th><th>Detay</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.id}><th scope="row">{row.name}</th><td>{campaignStates[row.status]}</td>
      <td>{marketDate(row.from)} – {marketDate(row.to)}</td><td>{channelName(row.channel)}</td><td>{format(row.audience)}</td><td>{format(row.converted)}</td>
      <td><button className="text-action" type="button" aria-label={row.name+' detaylarını gör'} onClick={()=>onOpen(row.id)}>Detay</button></td></tr>)}</tbody>
  </table></div>
}
export function CampaignDirectory({open,query,onClose,onOpen}:{open:boolean;query:string;onClose:()=>void;onOpen:(id:string)=>void}){
  const [page,setPage]=useState(1)
  const [draft,setDraft]=useState({q:'',status:'',channel:'',goal:'',owner:'',sort:'date',from:'',to:''})
  const [filters,setFilters]=useState(draft)
  const params=new URLSearchParams(query)
  Object.entries(filters).forEach(([key,value])=>{if(value)params.set(key,value)})
  if(filters.from&&filters.to)params.set('preset','custom')
  params.set('page',String(page))
  const {result,retry}=useDemoQuery<CampaignList>(open?'/api/demo/marketing/campaigns?'+params:null)
  const set=(key:keyof typeof draft,value:string)=>setDraft(old=>({...old,[key]:value}))
  const data=result?.data
  return <ChartFocusDialog title="Kampanya listesi" open={open} onClose={onClose}>
    <form className="market-form" onSubmit={event=>{event.preventDefault();setFilters(draft);setPage(1)}}>
      <label>Kampanya adı<input value={draft.q} onChange={e=>set('q',e.target.value)}/></label>
      <label>Durum<select value={draft.status} onChange={e=>set('status',e.target.value)}><option value="">Tümü</option>{Object.entries(campaignStates).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Kanal<select value={draft.channel} onChange={e=>set('channel',e.target.value)}><option value="">Tümü</option>{channels.map(row=><option key={row} value={row}>{channelName(row)}</option>)}</select></label>
      <label>Amaç<select value={draft.goal} onChange={e=>set('goal',e.target.value)}><option value="">Tümü</option>{goals.map(row=><option key={row}>{row}</option>)}</select></label>
      <label>Sorumlu<input value={draft.owner} onChange={e=>set('owner',e.target.value)}/></label>
      <label>Başlangıç<input type="date" value={draft.from} required={Boolean(draft.to)} max={draft.to||undefined} onChange={e=>set('from',e.target.value)}/></label>
      <label>Bitiş<input type="date" value={draft.to} required={Boolean(draft.from)} min={draft.from||undefined} onChange={e=>set('to',e.target.value)}/></label>
      <label>Sıralama<select value={draft.sort} onChange={e=>set('sort',e.target.value)}><option value="date">En yeni</option><option value="reach">Erişim</option><option value="deliveries">Atfedilen teslim</option></select></label>
      <button type="submit" className="button">Filtrele</button>
    </form>
    {open&&!result&&<SkeletonLoader label="Kampanyalar yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&(data.total?<><CampaignTable rows={data.rows} onOpen={onOpen}/>
      <nav className="market-actions"><button type="button" className="button button-secondary" disabled={data.page<=1} onClick={()=>setPage(data.page-1)}>Önceki</button>
        <span>{data.page} / {Math.ceil(data.total/data.size)} · {data.total} kampanya</span>
        <button type="button" className="button button-secondary" disabled={data.page*data.size>=data.total} onClick={()=>setPage(data.page+1)}>Sonraki</button></nav>
    </>:<p role="status">Bu filtrelerle kampanya bulunamadı.</p>)}
  </ChartFocusDialog>
}
const actionLabels:Record<string,string>={edit:'Taslağı düzenle',submit:'Onaya gönder',approve:'Onayla',reject:'Reddet','request-changes':'Düzenleme iste',schedule:'Planla',archive:'Arşivle'}
export function CampaignDrawer({id,query,onClose,onEdit,onUpdated}:{id:string|null;query:string;onClose:()=>void;onEdit:(row:CampaignDetail)=>void;onUpdated:()=>void}){
  const {result,retry}=useDemoQuery<CampaignDetail>(id?'/api/demo/marketing/campaigns/'+id+'?'+query:null)
  return <DetailDrawer title={result?.data?result.data.name+' · Kampanya 360°':'Kampanya 360°'} open={Boolean(id)} onClose={onClose}>
    {id&&!result&&<SkeletonLoader label="Kampanya yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {result?.data&&<Profile key={result.data.id+String(result.data.version)} data={result.data} onEdit={onEdit} onUpdated={onUpdated}/>}
  </DetailDrawer>
}
function Profile({data,onEdit,onUpdated}:{data:CampaignDetail;onEdit:(row:CampaignDetail)=>void;onUpdated:()=>void}){
  const [tab,setTab]=useState('summary'),[action,setAction]=useState(''),[reason,setReason]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  async function apply(){
    setBusy(true);setMessage('')
    try{await post('/campaigns/'+data.id+'/'+action,{version:data.version,reason});onUpdated()}catch(error){
      setMessage(error instanceof Error?error.message:'İşlem tamamlanamadı.')
    }finally{setBusy(false)}
  }
  const tabs=[
    {id:'summary',label:'Genel Özet',content:<><div className="market-plan"><p>{campaignStates[data.status]} · {channelName(data.channel)}</p>
      <p>{marketDate(data.from)} – {marketDate(data.to)}</p>{data.owner&&<p>Sorumlu · {data.owner}</p>}
      {data.plan&&<><p>{data.goal} · {data.plan.type}</p><p>{data.plan.message}</p></>}
      {data.reach===null&&<p>Bu kampanyada ölçülmüş performans yok.</p>}</div>
      <details className="source-note"><summary>Kaynak ve kimlik</summary><p>{data.status==='historical'?'Tarihsel sentetik kaynak':
        data.status==='synthetic_complete'?'Sentetik kampanya olayları':'Yerel kampanya planı'} · {data.id}</p></details>
      {data.reach!==null&&<div className="market-kpis market-preview">
        <KPICard label="İzinli hedef" icon={UsersRound} value={format(data.audience)}/>
        <KPICard label="Benzersiz erişim" icon={Eye} value={format(data.reach)}/>
        <KPICard label="Kanıtlı teslim" icon={PackageCheck} value={format(data.deliveries)}/>
      </div>}</>},
    {id:'audience',label:'Hedef Kitle',content:data.preview?<Preview data={data.preview}/>:<p>İzin kanıtı olan hedef kitle · {format(data.audience)}</p>},
    {id:'conversion',label:'Dönüşüm',content:<><Funnel row={data}/><p>Atfedilen teslim {format(data.deliveries)} · İlk ücretli öğrenci {format(data.acquired)}</p>
      {data.promotionRedemptions!==undefined&&data.deliveries!==null&&<p>Kampanyanın promosyonuyla teslim · {data.promotionRedemptions}</p>}
      <p>Ham tarihsel atıf · {data.raw}</p></>},
    {id:'channel',label:'Kanal Performansı',content:<div className="market-plan"><p>{channelName(data.channel)} · benzersiz erişim {format(data.reach)}</p>
      <p>Tıklama {format(data.clicks)} · {data.denominator} {format(data.exposures)}</p><p>{data.denominator==='Gönderim'?'Gönderim başına tıklama':'Gösterim başına tıklama'} · {format(data.ctr,'percent')}</p></div>},
    {id:'history',label:'Onay Geçmişi',content:data.history?.length?<ol className="market-history">{data.history.map((row,index)=><li key={index}><strong>{campaignStates[row.state]}</strong>
      <span>{row.actor} · {new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(row.date))}</span><p>{row.reason}</p></li>)}</ol>:<p>Bu kampanyada onay geçmişi yok.</p>},
  ]
  if(data.finance||data.plan)tabs.splice(4,0,{id:'budget',label:data.finance?'Bütçe ve Maliyet':'Planlanan bütçe',content:<div className="market-plan">
    <p>Planlanan bütçe · {format(data.finance?.budget??(data.plan?Number(data.plan.budget)*100:null),'money')}</p>
    {data.finance&&<><p>Simüle harcama · {format(data.finance.cost,'money')}</p><p>Atfedilen standart hacim · {format(data.finance.value,'money')}</p>
      <p>ROAS · {format(data.finance.roas,'multiple')} · CPA · {format(data.finance.cpa,'money')}</p></>}
  </div>})
  return <>
    <AccessibleTabs label="Kampanya 360° bölümleri" tabs={tabs} activeId={tab} onChange={setTab}/>
    {Boolean(data.actions?.length)&&<section className="market-review" aria-label="Kampanya onay işlemleri">
      <h3>Kampanya işlemleri</h3><div className="market-actions">{data.actions!.map(key=><button key={key} type="button"
        className="button button-secondary" disabled={busy} onClick={()=>key==='edit'?onEdit(data):setAction(key)}>{actionLabels[key]}</button>)}</div>
      {action&&<form className="market-form" onSubmit={e=>{e.preventDefault();void apply()}}>
        {action!=='submit'&&<label>Gerekçe<input value={reason} required minLength={5} maxLength={240} onChange={e=>setReason(e.target.value)}/></label>}
        <button className="button" type="submit" disabled={busy}>{actionLabels[action]} · Doğrula</button>
      </form>}
      {message&&<ErrorState message={message}/>}
    </section>}
  </>
}
export function planWith(rules:AudienceRules,channel:string):Plan{return {...emptyPlan,rules,channel}}

