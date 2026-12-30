import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { ErrorState,SkeletonLoader } from '../../components/ui/Feedback'
import { useDemoQuery } from '../students/useStudentsQuery'
import { segments } from '../../domain/analytics'
import { type Input,type Scenario,type ScenarioResult,type ScenarioValues } from '../../domain/decisionLab'
import { number,pct,tl } from './AnalyticsPlots'
import './decision-lab.css'

export function readable(value:number|null,unit:string){
  return unit==='money'?tl(value):unit==='ratio'?pct(value):number(value)
}
export async function requestLab(path:string,body:object,signal?:AbortSignal){
  const res=await fetch('/api/demo/analytics/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  if(!res.ok)throw Error((await res.json()).error??'Analiz tamamlanamadı.')
  return res
}
type Template={id:Scenario;label:string;inputs:Input[]}
const groups={never:'İlk müşteri edinimi',risk:'45–59 gün · risk',passive:'60+ gün · pasif',recent:'Sadakat',
  ...Object.fromEntries(Object.entries(segments).map(([key,value])=>['rfm:'+key,value]))}
export function ScenarioLab({initial='',target=''}:{initial?:string;target?:string}){
  const {result}=useDemoQuery<{templates:Template[]}>('/api/demo/analytics/scenarios/templates')
  const [selected,setSelected]=useState(initial),[values,setValues]=useState<ScenarioValues>({})
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[source,setSource]=useState('historical'),[kind,setKind]=useState('standard')
  const [channel,setChannel]=useState('uygulama'),[funding,setFunding]=useState('business')
  const [audience,setAudience]=useState([Object.hasOwn(groups,target)?target:'risk'])
  const [compare,setCompare]=useState<ScenarioResult[]>(),[compareError,setCompareError]=useState(''),[comparing,setComparing]=useState(false)
  const [cell,setCell]=useState<{discount:number;lift:number;value:number}>()
  const templates=result?.data?.templates??[]
  const choice=templates.find(row=>row.id===selected)??templates[0]
  const key=JSON.stringify(choice?{scenario:choice.id,values,from,to,kind,source:choice.id==='discount'?source:'historical',channel,funding,audience}:null)
  const [calculated,setCalculated]=useState<{key:string;data?:ScenarioResult;error?:string}>()
  useEffect(()=>{
    if(key==='null')return
    const ctrl=new AbortController()
    const timer=window.setTimeout(()=>{
      void requestLab('scenarios/calculate',JSON.parse(key),ctrl.signal).then(response=>response.json()).then((data:ScenarioResult)=>{
        if(!ctrl.signal.aborted)setCalculated({key,data})
      }).catch(error=>{if(!ctrl.signal.aborted)setCalculated({key,error:error.message})})
    },230)
    return ()=>{window.clearTimeout(timer);ctrl.abort()}
  },[key])
  const active=calculated?.key===key?calculated:undefined
  const current=active?.data
  const reset=()=>{setValues({});setSource('historical');setChannel('uygulama');setFunding('business');setKind('standard');setFrom('');setTo('');setAudience(['risk'])}
  async function executeComparison(){
    setComparing(true);setCompareError('')
    try{const response=await requestLab('scenarios/compare',JSON.parse(key));setCompare((await response.json()).runs)}
    catch(error){setCompareError(error instanceof Error?error.message:'Karşılaştırma başarısız.')}
    finally{setComparing(false)}
  }
  if(!result)return <SkeletonLoader label="Senaryolar yükleniyor"/>
  if(result.error)return <ErrorState message={result.error}/>
  if(!choice)return null
  return <div className="lab-layout">
    <section className="card lab-panel"><h2>Varsayımlar</h2><label>Senaryo türü<select value={choice.id} onChange={e=>{setSelected(e.target.value);reset()}}>
      {templates.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
      <div className="lab-fields">
        <label>Başlangıç<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
        <label>Bitiş<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
        {choice.id==='discount'&&<><label>Temel kaynak<select value={source} onChange={e=>setSource(e.target.value)}>
          <option value="historical">Geçmiş dönem</option><option value="forecast">14 günlük tahmin</option></select></label>
          <label>İndirim finansmanı<select value={funding} onChange={e=>setFunding(e.target.value)}><option value="business">İşletme</option><option value="platform">Platform</option></select></label></>}
        {choice.id==='delivery'&&<label>Rezervasyon türü<select value={kind} onChange={e=>setKind(e.target.value)}><option value="standard">Standart</option><option value="suspended">Askıda</option></select></label>}
        {choice.id==='winback'&&<label>Kanal<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="uygulama">Uygulama içi</option><option value="e-posta">E-posta</option></select></label>}
      </div>
      {choice.id==='winback'&&<fieldset className="lab-audience"><legend>Hedef kitle · en fazla 5</legend>{Object.entries(groups).map(([id,label])=><label key={id}>
        <input type="checkbox" checked={audience.includes(id)} disabled={!audience.includes(id)&&audience.length>=5}
          onChange={e=>setAudience(old=>e.target.checked?[...old,id]:old.length>1?old.filter(item=>item!==id):old)}/>{label}</label>)}</fieldset>}
      {choice.inputs.map(input=><div className="lab-slider" key={input.key}><label>{input.label}
        <input type="range" min={input.min} max={input.max} step={input.step} value={values[input.key]??input.value}
          onChange={e=>setValues(old=>({...old,[input.key]:Number(e.target.value)}))}/></label>
        <input aria-label={input.label+' sayısal giriş'} type="number" min={input.min} max={input.max} step={input.step}
          value={values[input.key]??input.value} onChange={e=>setValues(old=>({...old,[input.key]:Number(e.target.value)}))}/>
      </div>)}
      <button type="button" className="button button-secondary" onClick={reset}>Varsayılana dön</button>
    </section>
    <section className="card lab-panel" aria-label="Senaryo sonuçları"><header><h2>Senaryo sonuçları</h2>
      <button type="button" className="button" disabled={!current||comparing} onClick={()=>void executeComparison()}>{comparing?'Hesaplanıyor…':'Üç senaryoyu karşılaştır'}</button></header>
      {!active&&<SkeletonLoader label="Senaryo hesaplanıyor"/>}
      {active?.error&&<ErrorState message={active.error}/>}
      {compareError&&<ErrorState message={compareError}/>}
      {current&&<>
        <p className="supporting-text">{current.from} – {current.to} · {current.version}</p>
        <div className="lab-results">{current.metrics.map(row=><article key={row.label}><h3>{row.label}</h3><strong>{readable(row.value,row.unit)}</strong>
          <small>Temel {readable(row.base,row.unit)} · fark {readable(row.change,row.unit)} · {pct(row.relative)}</small></article>)}</div>
        {current.heat&&<table className="lab-heat"><caption>Duyarlılık · indirim × talep değişimi</caption><thead><tr><th>İndirim</th>{[-20,0,20,40,60].map(v=><th key={v}>{v}%</th>)}</tr></thead>
          <tbody>{[0,10,20,30,40].map(v=><tr key={v}><th scope="row">{v}%</th>{current.heat!.filter(row=>row.discount===v).map(row=><td key={row.lift}>
            <button type="button" onClick={()=>setCell(row)} style={{backgroundColor:'rgba(123,64,115,'+(.06+.40*row.value/Math.max(1,...current.heat!.map(item=>item.value)))+')'}}>
              {readable(row.value,current.metrics.some(item=>item.unit==='money')?'money':'count')}</button></td>)}</tr>)}</tbody></table>}
        {cell&&current.heat&&<div className="an-controls" role="status"><span>İndirim %{cell.discount} · talep değişimi %{cell.lift}</span>
          <button className="text-action" type="button" onClick={()=>setValues(old=>({...old,discount:cell.discount,lift:cell.lift}))}>Varsayımları uygula</button></div>}
        {choice.id==='winback'&&(current.metrics[0]?.value??0)>0&&<Link className="button button-secondary"
          to={'/pazarlama?'+new URLSearchParams({union:current.assumptions.audience.join(','),channel,cut:current.to})}>Onaylayıp hedef kitleyi aç</Link>}
        <details><summary>Yöntem ve sınırlılıklar</summary><p>{current.method} · kesim {current.asOf}</p><ul>{current.notes.map(note=><li key={note}>{note}</li>)}</ul></details>
      </>}
    </section>
    <ChartFocusDialog open={Boolean(compare)} title="Senaryo karşılaştırması" onClose={()=>setCompare(undefined)}>
      {compare&&<><p>Temel ve temkinli sütunlar düzenlenebilir varsayımlardan türetilen örneklerdir.</p>
        <div className="an-scroll"><table><thead><tr><th>Ölçü</th><th>Temel</th><th>Temkinli</th><th>Alternatif</th><th>Fark</th><th>Fark (%)</th></tr></thead>
          <tbody>{compare[2].metrics.map((row,i)=><tr key={row.label}><th scope="row">{row.label}</th>{compare.map((run,j)=><td key={j}>{readable(run.metrics[i]?.value??null,row.unit)}</td>)}
            <td>{readable(row.value===null||compare[0].metrics[i]?.value==null?null:row.value-compare[0].metrics[i].value!,row.unit)}</td><td>{pct(row.value===null||!compare[0].metrics[i]?.value?null:row.value/compare[0].metrics[i].value!-1)}</td></tr>)}</tbody></table></div>
        <details><summary>Varsayımlar ve gözlem</summary>{compare.map((run,index)=><p key={index}>{run.from} – {run.to} · {Object.entries(run.assumptions.values).map(([k,v])=>k+' '+v).join(', ')}</p>)}</details></>}
    </ChartFocusDialog>
  </div>
}
