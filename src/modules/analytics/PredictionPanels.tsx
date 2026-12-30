import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { ErrorState,SkeletonLoader } from '../../components/ui/Feedback'
import { useDemoQuery } from '../students/useStudentsQuery'
import { SupportDrawer } from '../support/SupportPanels'
import type { Churn,Demand,Recommendation,ServiceRisk } from '../../domain/predictions'
import { number,pct } from './AnalyticsPlots'

const date=(value:string)=>new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeZone:'Europe/Istanbul'}).format(new Date(value.length===10?value+'T12:00:00+03:00':value))
const time=(value:string)=>new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(value))
function Chart({data}:{data:Demand}){
  const [hover,setHover]=useState<string>()
  const rows=[...data.history.map(row=>({...row,type:'Gerçekleşen',low:null,high:null})),
    ...data.forecast.map(row=>({...row,type:'Tahmin'}))]
  const top=Math.max(1,...rows.map(row=>row.high??row.value))
  const x=(i:number)=>42+i*690/Math.max(1,rows.length-1),y=(value:number)=>204-170*value/top
  const last=data.history.length-1
  const line=(from:number,to:number)=>rows.slice(from,to).map((row,i)=>x(i+from)+','+y(row.value)).join(' ')
  const interval=data.forecast.every(row=>row.high!==null)&&data.forecast.length>0
  const upper=data.forecast.map((row,i)=>x(i+last+1)+','+y(row.high!))
  const lower=data.forecast.map((row,i)=>x(i+last+1)+','+y(row.low!)).reverse()
  return <><svg className="pred-chart" viewBox="0 0 760 236" aria-label="Gerçekleşen ve tahmin edilen günlük rezervasyon">
    {[0,.25,.5,.75,1].map(level=><g key={level}><line x1="42" x2="732" y1={y(top*level)} y2={y(top*level)} stroke="#ded0db"/>
      <text x="5" y={y(top*level)+4}>{number(top*level)}</text></g>)}
    {interval&&<polygon points={[...upper,...lower].join(' ')} fill="#ffd995" fillOpacity=".65"/>}
    <polyline points={line(0,last+1)} fill="none" stroke="#4a2848" strokeWidth="2.4"/>
    {data.forecast.length>0&&<><line x1={x(last+.5)} x2={x(last+.5)} y1="22" y2="204" stroke="#96768e" strokeDasharray="3 3"/>
      <polyline points={line(last+1,rows.length)} fill="none" stroke="#c4422a" strokeWidth="2.7" strokeDasharray="6 4"/></>}
    {rows.map((row,i)=><circle key={row.date} cx={x(i)} cy={y(row.value)} r={hover===row.date?5:2.6} fill={row.type==='Tahmin'?'#c4422a':'#4a2848'}
      tabIndex={0} aria-label={row.type+' · '+date(row.date)+' · '+number(row.value)}
      onFocus={()=>setHover(row.date)} onBlur={()=>setHover(undefined)} onMouseEnter={()=>setHover(row.date)} onMouseLeave={()=>setHover(undefined)}>
      <title>{date(row.date)} · {row.type} {number(row.value)}{row.low!==null?' · '+number(row.low)+'–'+number(row.high):''}</title></circle>)}
    {rows.length>0&&<><text x="42" y="226">{date(rows[0].date)}</text><text x="650" y="226">{date(rows.at(-1)!.date)}</text></>}
  </svg><p className="supporting-text" role="status">{hover?date(hover)+' · '+number(rows.find(row=>row.date===hover)?.value??null)+' rezervasyon':
    'Gerçekleşen · Tahmin'+(interval?' · Geçmiş hata bandı':'')}</p></>
}
export function ForecastCenter({admin}:{admin:boolean}){
  const [kind,setKind]=useState('standard'),[horizon,setHorizon]=useState('14'),[category,setCategory]=useState(''),[business,setBusiness]=useState('')
  const [panel,setPanel]=useState<'models'|'risk'|'table'|'chart'|'business'>(),[selected,setSelected]=useState('')
  const params=new URLSearchParams({kind,horizon,category,business})
  const forecast=useDemoQuery<Demand>('/api/demo/analytics/predictions/demand?'+params)
  const risk=useDemoQuery<Churn>('/api/demo/analytics/predictions/churn')
  const performance=useDemoQuery<Demand>(admin&&panel==='models'?'/api/demo/analytics/models/performance?'+params:null)
  const data=forecast.result?.data, churn=risk.result?.data
  return <><div className="bento-grid an-grid pred-grid">
    <section className="card an-panel an-wide" aria-label="Rezervasyon talep tahmini"><header><h2>Rezervasyon talep tahmini</h2>
      <div className="an-controls">{admin&&<button className="text-action" type="button" onClick={()=>setPanel('models')}>Model Performansı</button>}
        <button className="text-action" type="button" onClick={()=>setPanel('chart')} disabled={!data}>Grafiği büyüt</button>
        <button className="text-action" type="button" onClick={()=>setPanel('table')} disabled={!data}>Veri tablosu</button></div></header>
      <div className="an-controls">
        <label>Rezervasyon türü<select value={kind} onChange={e=>setKind(e.target.value)}><option value="standard">Standart</option><option value="suspended">Askıda</option></select></label>
        <label>Tahmin ufku<select value={horizon} onChange={e=>setHorizon(e.target.value)}>{[7,14,30].map(n=><option key={n} value={n}>{n} gün</option>)}</select></label>
        <label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Tümü</option>
          {data?.options.categories.map(row=><option key={row}>{row}</option>)}</select></label>
        <label>İşletme<select value={business} onChange={e=>setBusiness(e.target.value)}><option value="">Tümü</option>
          {data?.options.businesses.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      </div>
      {!forecast.result&&<SkeletonLoader label="Tahmin hesaplanıyor"/>}
      {forecast.result?.error&&<ErrorState message={forecast.result.error} onRetry={forecast.retry}/>}
      {data&&<><p className="supporting-text">{time(data.asOf)} · {data.method??'Tahmin için yeterli gözlem yok'} · {data.observations} rezervasyon / {data.days} tam gün</p>
        <Chart data={data}/><p className="supporting-text">Kesirli değerler beklenen rezervasyon adedidir. Standart yöntem ayrılmış testte son gözlem referansını geçemedi.</p></>}
    </section>
    <section className="card an-panel" aria-label="Kategori tahminleri"><header><h2>Kategori tahminleri</h2></header>
      <div className="an-diagnostic">{data?.categories.map(row=><button key={row.label} type="button" onClick={()=>setCategory(row.label)} aria-pressed={category===row.label}>
        <span>{row.label}</span><meter value={row.total??0} max={Math.max(1,...data.categories.map(item=>item.total??0))}/><strong>{number(row.total)}</strong></button>)}</div>
    </section>
    <section className="card an-panel" aria-label="Müşteri kaybı riski"><header><h2>Pasifleşme riski</h2>
      <button className="text-action" type="button" onClick={()=>setPanel('risk')} disabled={!churn}>Risk kuralı ve test</button></header>
      {risk.result?.error&&<ErrorState message={risk.result.error} onRetry={risk.retry}/>}
      {churn&&<><p className="supporting-text">Takvim kuralı · RFM risk segmentinden ayrı · Test recall %50,91</p><div className="an-diagnostic">{churn.tiers.map(row=><button key={row.key} data-tier={row.key} type="button" onClick={()=>setSelected(row.key)}
        aria-pressed={selected===row.key} title={row.condition+' · son ücretli teslimden geçen süre'}>
        <span>{row.label} · {row.condition}</span><meter max={churn.eligible||1} value={row.count??0}/><strong>{number(row.count)}</strong></button>)}</div>
        <p className="supporting-text">{churn.eligible} uygun · {churn.passive} zaten pasif · {churn.never} ücretli geçmiş yok</p>
        {selected&&<p className="supporting-text">{churn.tiers.find(row=>row.key===selected)?.condition} · son ücretli teslimden bu yana geçen gün</p>}
        {selected==='high'&&<Link className="button button-secondary" to={'/pazarlama?life=risk&cut='+churn.asOf.slice(0,10)}>İzinli kitleye git</Link>}
      </>}
    </section>
    {churn?.business&&<section className="card an-panel an-wide" aria-label="İşletme operasyon eğilimleri"><header><h2>İşletme operasyon eğilimleri</h2>
      <button className="text-action" type="button" onClick={()=>setPanel('business')}>Detayları Gör</button></header>
      <div className="pred-dumbbell">{churn.business.map(row=>{
        const prior=row.priorCancel/row.prior,current=row.cancel/row.current,left=Math.min(prior,current)*100
        return <div key={row.id}><span>{row.name}</span><div className="lab-dots" aria-hidden="true">
          <b style={{left:left+'%',width:Math.abs(prior-current)*100+'%'}}/><i style={{left:prior*100+'%'}}/><i style={{left:current*100+'%'}}/></div>
          <small>{pct(prior)} (n={row.prior}) → {pct(current)} (n={row.current})</small></div>
      })}</div>
      <p className="supporting-text">İşletme kaynaklı iptaller · her dönemde en az 10 rezervasyon. Teslim alınmaması ayrı müşteri olayıdır.</p>
    </section>}
  </div>
  <ChartFocusDialog open={Boolean(panel)} title={panel==='models'?'Model Performansı':panel==='risk'?'Pasifleşme göstergesi':
    panel==='chart'?'Talep tahmin grafiği':panel==='business'?'İşletme operasyon ayrıntısı':'Talep veri tablosu'} onClose={()=>setPanel(undefined)}>
    {panel==='chart'&&data&&<Chart data={data}/>}
    {panel==='business'&&churn?.business&&<div className="an-scroll"><table><thead><tr><th>İşletme</th><th>Önceki iptal</th><th>Son 30 gün iptal</th><th>Gelmedi</th></tr></thead>
      <tbody>{churn.business.map(row=><tr key={row.id}><th>{row.name}</th><td>{row.priorCancel}/{row.prior}</td><td>{row.cancel}/{row.current}</td><td>{row.noShow}</td></tr>)}</tbody></table></div>}
    {panel==='models'&&(!performance.result?<SkeletonLoader label="Model sonuçları yükleniyor"/>:performance.result.error?
      <ErrorState message={performance.result.error} onRetry={performance.retry}/>:performance.result.data&&<ModelPanel data={performance.result.data}/>)}
    {panel==='risk'&&churn&&<><p>{churn.version} · 30 gün · 45–59 gündür ücretli teslimi olmayan uygun öğrenciler yüksek risk işaretini alır.</p>
      <p>Validasyon: {churn.periods.validation} · Test: {churn.periods.test}. Ayrı öğrenci grupları.</p>
      <table><thead><tr><th>Kapsam</th><th>Doğru risk</th><th>Yanlış alarm</th><th>Kaçan risk</th><th>Doğru düşük</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead>
        <tbody>{[churn.validation,churn.test].map((row,i)=><tr key={i}><th>{i?'Test':'Doğrulama'}</th><td>{row.tp}</td><td>{row.fp}</td><td>{row.fn}</td><td>{row.tn}</td>
          <td>{pct(row.precision)}</td><td>{pct(row.recall)}</td><td>{pct(row.f1)}</td></tr>)}</tbody></table>
      <p>Takvim kuralı · olasılık tahmini üretilmez.</p></>}
    {panel==='table'&&data&&<div className="an-scroll pred-table"><table><thead><tr><th>Gün</th><th>Kapsam</th><th>Rezervasyon</th><th>Hata bandı</th></tr></thead>
      <tbody>{[...data.history.map(row=>({...row,low:null,high:null,kind:'Gerçekleşen'})),...data.forecast.map(row=>({...row,kind:'Tahmin'}))].map(row=>
        <tr key={row.date}><th>{date(row.date)}</th><td>{row.kind}</td><td>{number(row.value)}</td><td>{row.low===null?'—':number(row.low)+'–'+number(row.high)}</td></tr>)}</tbody></table></div>}
  </ChartFocusDialog></>
}
function ModelPanel({data}:{data:Demand}){
  return <><p><strong>{data.method??'Yetersiz örneklem'}</strong> · {data.version} · {data.horizon} günlük ufuk</p>
    <p>Eğitim {data.periods.train} · Doğrulama {data.periods.validation} · Test {data.periods.test}</p>
    <div className="an-scroll"><table><caption>{data.observations} rezervasyon · {data.days} tam gün</caption><thead><tr>
      {['Yöntem','Doğrulama MAE','Test MAE','RMSE','WAPE','Sapma','Test n'].map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{data.methods.map(row=><tr key={row.name}><th>{row.name}</th><td>{number(row.validation.mae)}</td><td>{number(row.test?.mae??null)}</td>
        <td>{number(row.test?.rmse??null)}</td><td>{pct(row.test?.wape??null)}</td><td>{number(row.test?.bias??null)}</td><td>{number(row.test?.n??null)}</td></tr>)}</tbody></table></div>
    <p>En düşük doğrulama MAE seçilir. Son gözlem referanstır. Test bölümü seçimden ayrıdır. Kısmi 24 Aralık dışarıda. Gölge geçmiş mutlak hata bandıdır.</p></>
}
const duration=(hours:number)=>{const days=Math.floor(hours/24);return (days?days+" gün ":"")+number(hours-days*24)+" saat"}
export function ServiceCenter(){
  const query=useDemoQuery<ServiceRisk>('/api/demo/analytics/predictions/service')
  const [ticket,setTicket]=useState<string|null>(null),[showQueue,setShowQueue]=useState(false)
  const data=query.result?.data
  return <>{!query.result&&<SkeletonLoader label="Hizmet öngörüsü yükleniyor"/>}
    {query.result?.error&&<ErrorState message={query.result.error} onRetry={query.retry}/>}
    {data&&<div className="bento-grid an-grid">
      <section className="card an-panel an-wide" aria-label="SLA önceliklendirme"><header><h2>İlk yanıt önceliği</h2>
        <Link to="/musteri-hizmetleri?kuyruk=1" className="text-action">Yetkili kuyruk</Link></header>
        <p>{data.approaching} yaklaşan · {data.overdue} aşılmış · {data.unknown} SLA ölçümü yok · {data.total} vaka</p>
        <ul className="pred-queue">{data.queue.slice(0,4).map(row=><li key={row.id}><button className="text-action" type="button" onClick={()=>setTicket(row.id)}>{row.code}</button>
          <span><strong data-urgency={row.priority}>{row.priority==="urgent"?"Acil":"Normal"}</strong> · {duration(Math.abs(row.hours))} {row.overdue?"aşıldı":"kaldı"} · {duration(row.age)} açık</span></li>)}</ul>{data.queue.length>4&&<button type="button" className="text-action" onClick={()=>setShowQueue(true)}>Tüm öncelikli vakalar ({data.queue.length})</button>}
      </section>
      <section className="card an-panel"><h2>İlk yanıt süre dağılımı</h2><div className="an-frequency">{data.distribution.map(row=><div key={row.label}><span>{row.label}</span>
        <div className="lab-urgency-track" aria-hidden="true">{[row.urgent,row.normal].map((value,i)=><i key={i} style={{width:(100*value/Math.max(1,...data.distribution.map(item=>item.normal+item.urgent)))+"%"}}/>)}</div><strong>{row.urgent} acil / {row.normal} normal</strong></div>)}</div></section>
      <section className="card an-panel"><h2>Haftalık açılış yoğunluğu</h2><div className="an-frequency">{data.weekly.map(row=><div key={row.label}><span>{date(row.label)}</span>
        <meter value={row.count} max={Math.max(1,...data.weekly.map(item=>item.count))}/><strong>{row.count}</strong></div>)}</div></section>
    </div>}
    <ChartFocusDialog open={showQueue} title="Öncelikli destek vakaları" onClose={()=>setShowQueue(false)}><ul className="pred-queue">{data?.queue.map(row=><li key={row.id}><button className="text-action" type="button" onClick={()=>{setShowQueue(false);setTicket(row.id)}}>{row.code}</button><span>{row.priority==="urgent"?"Acil":"Normal"} · {duration(Math.abs(row.hours))} {row.overdue?"aşıldı":"kaldı"}</span></li>)}</ul></ChartFocusDialog>
    <SupportDrawer id={ticket} query="preset=all" staff={[]} onClose={()=>setTicket(null)} onChange={query.retry}/>
  </>
}
export function DecisionCenter(){
  const query=useDemoQuery<Recommendation[]>('/api/demo/analytics/recommendations')
  const [group,setGroup]=useState(''),[detail,setDetail]=useState<Recommendation>()
  const rows=query.result?.data
  return <><div className="an-controls"><label>Aksiyon türü<select value={group} onChange={e=>setGroup(e.target.value)}>
    <option value="">Tümü</option>{[...new Set(rows?.map(row=>row.group))].map(value=><option key={value}>{value}</option>)}</select></label></div>
    {!query.result&&<SkeletonLoader label="Öneriler hesaplanıyor"/>}{query.result?.error&&<ErrorState message={query.result.error} onRetry={query.retry}/>}
    <div className="bento-grid an-grid">{rows?.filter(row=>!group||row.group===group).map(row=><section key={row.id} className="card an-panel pred-action">
      <header><h2>{row.title}</h2><strong data-priority={row.priority}>{row.priority}</strong></header>
      <p>{row.count} · {row.id==='category'?'tahmini rezervasyon':row.group==='Destek'?'vaka':row.group==='Dayanışma'?'fiziksel paket':row.group==='Operasyon'?'iptal':'aday öğrenci'}</p><div className="an-controls"><button type="button" className="text-action" onClick={()=>setDetail(row)}>Detayları Gör</button>
        <Link className="button button-secondary" to={row.href}>{row.action}</Link>
        {(['never','risk','passive','recent'].includes(row.id)||row.group==='Destek'||row.group==='Dayanışma')&&
          <Link className="text-action" to={'/analitik?'+new URLSearchParams({workspace:'scenario',
            type:row.group==='Destek'?'sla':row.group==='Dayanışma'?'solidarity':'winback',target:row.id})}>Senaryoyu incele</Link>}</div></section>)}</div>
    <ChartFocusDialog open={Boolean(detail)} title={detail?.title??'Öneri ayrıntısı'} onClose={()=>setDetail(undefined)}>
      {detail&&<><p>{detail.detail}</p><Link className="button" to={detail.href}>{detail.action}</Link></>}
    </ChartFocusDialog></>
}
