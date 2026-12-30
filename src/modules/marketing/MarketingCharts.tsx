import { useState } from 'react'
import type { CampaignPoint } from '../../domain/marketing'

const number=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2})
const money=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'})
const dateFormat=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeZone:'Europe/Istanbul'})
export const marketDate=(day:string)=>day?dateFormat.format(new Date(day+'T12:00:00+03:00')):'—'
export const channelName=(channel:string)=>channel==='uygulama'?'Uygulama içi':channel==='e-posta'?'E-posta':channel
export const format=(value:number|null,unit?:string)=>value===null?'Ölçüm yok':
  unit==='money'?money.format(value/100):unit==='percent'?'%'+number.format(value*100):unit==='multiple'?number.format(value)+'×':number.format(value)
export function Ranking({rows,admin,onOpen,scoped=false}:{rows:CampaignPoint[];admin:boolean;onOpen:(id:string)=>void;scoped?:boolean}){
  const [metric,setMetric]=useState('reach')
  const [hover,setHover]=useState('')
  const metrics:Record<string,string>=scoped?{reach:'Erişim',rate:'Dönüşüm oranı',converted:'Dönüşen öğrenci',ctr:'Tıklama oranı'}:
    {reach:'Erişim',engagement:'Etkileşim',deliveries:'Ücretli paket teslimi',acquired:'İlk alışveriş',
    rate:'Dönüşüm oranı',converted:'Dönüşen öğrenci',...(admin?{roas:'ROAS',cpa:'CPA'}:{})}
  const value=(row:CampaignPoint)=>metric==='roas'?row.finance?.roas??null:metric==='cpa'?row.finance?.cpa??null:row[metric as 'reach'|'engagement'|'converted'|'deliveries'|'acquired'|'rate'|'ctr']
  const ordered=[...rows].sort((a,b)=>metric==='cpa'?(value(a)??Infinity)-(value(b)??Infinity):(value(b)??-1)-(value(a)??-1))
  const peak=Math.max(1,...ordered.map(row=>value(row)??0))
  const unit=metric==='cpa'?'money':metric==='roas'?'multiple':metric==='rate'||metric==='ctr'?'percent':undefined
  return <><label className="market-select">Karşılaştırma ölçüsü<select value={metric} onChange={e=>setMetric(e.target.value)}>
    {Object.entries(metrics).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <div className="market-rank">{ordered.filter(row=>value(row)!==null).map(row=><button key={row.id} type="button" onClick={()=>onOpen(row.id)}
      title={channelName(row.channel)+' · '+format(value(row),unit)+' · Kampanya '+row.id.slice(0,8)}
      onMouseEnter={()=>setHover(row.id)} onMouseLeave={()=>setHover('')} onFocus={()=>setHover(row.id)} onBlur={()=>setHover('')}>
      <span>{row.name}<small className="market-source">{marketDate(row.from)} · {channelName(row.channel)}</small></span><strong>{format(value(row),unit)}</strong>
      <i aria-hidden="true"><b style={{width:(value(row)??0)*100/peak+'%'}}/></i>
      {hover===row.id&&<small role="tooltip">{channelName(row.channel)} · {metrics[metric]}</small>}
    </button>)}</div>
    {ordered.some(row=>value(row)===null)&&<details className="market-unmeasured">
      <summary>Ölçüm yok · {ordered.filter(row=>value(row)===null).length} kampanya</summary>
      <ul>{ordered.filter(row=>value(row)===null).map(row=><li key={row.id}><button className="text-action" type="button" onClick={()=>onOpen(row.id)}>
        {row.name} · {marketDate(row.from)} · {channelName(row.channel)}</button></li>)}</ul>
    </details>}</>
}
export function Funnel({row,onOpen,scoped=false}:{row:CampaignPoint|undefined;onOpen?:(id:string)=>void;scoped?:boolean}){
  const [selected,setSelected]=useState('')
  if(!row)return <p className="supporting-text">Bu kapsamda ölçülmüş kampanya yok.</p>
  if(scoped&&onOpen&&!row.stages.length&&row.reach!==null&&row.converted!==null&&row.rate!==null)return <div className="market-rank">
    {[{label:'Erişilen öğrenci',value:row.reach},{label:'Dönüşen öğrenci',value:row.converted}].map(item=><button key={item.label}
      type="button" title={item.label+' · '+format(item.value)} onClick={()=>onOpen(row.id)}>
      <span>{item.label}</span><strong>{format(item.value)}</strong>
      <i aria-hidden="true"><b style={{width:item.value*100/row.reach!+'%'}}/></i>
    </button>)}
    <p className="supporting-text">Kampanya dönüşümü · {format(row.rate,'percent')}</p>
  </div>
  if(!row.stages.length)return <><p className="supporting-text">Ardışık öğrenci hareketleri bu kampanyada ölçülemiyor.</p>
    <dl className="market-distributions"><dt>İzinli hedef</dt><dd>{format(row.audience)}</dd><dt>Erişim</dt><dd>{format(row.reach)}</dd>
      <dt>Dönüşen öğrenci</dt><dd>{format(row.converted)}</dd></dl></>
  const peak=Math.max(1,row.stages[0].count)
  return <ol className="market-funnel market-funnel-shaped">{row.stages.map((stage,i)=>{
    const previous=row.stages[i-1]?.count
    const loss=previous?format(1-stage.count/previous,'percent'):null
    const active=selected===row.id+stage.label
    return <li key={stage.label}>
      <button type="button" aria-pressed={active} title={stage.count+' / '+peak+' izinli hedef öğrenci'+(loss?' · Önceki aşamaya göre '+loss+' kayıp':'')}
        onClick={()=>setSelected(current=>current===row.id+stage.label?'':row.id+stage.label)}>
        <span>{stage.label}</span><strong>{format(stage.count)} · {format(stage.count/peak,'percent')}</strong>
        <span className="market-funnel-shape" aria-hidden="true"><i style={{width:stage.count*100/peak+'%'}}/></span>
        {loss&&<small>Önceki aşamaya göre {loss} kayıp</small>}
      </button>
      {active&&<div className="market-funnel-detail"><span>{stage.count} / {peak} izinli hedef öğrenci</span>
        {onOpen&&<button type="button" className="text-action" onClick={()=>onOpen(row.id)}>Kampanya detayını aç</button>}</div>}
    </li>
  })}</ol>
}
export function Efficiency({rows,onOpen}:{rows:CampaignPoint[];onOpen:(id:string)=>void}){
  const [hover,setHover]=useState<CampaignPoint>()
  const points=rows.filter(row=>row.rate!==null&&row.finance?.roas!==null&&row.finance?.roas!==undefined)
  if(!points.length)return <p className="supporting-text">Karşılaştırılabilir maliyet ve dönüşüm verisi yok.</p>
  const max=Math.max(1,...points.map(row=>row.finance!.roas!)), peak=Math.max(1,...points.map(row=>row.deliveries??0))
  const x=(value:number)=>52+350*value,y=(value:number)=>133-104*value/max
  return <><div className="market-axis"><span>ROAS</span><span>Alan · atfedilen teslim</span></div>
    <svg className="market-scatter" viewBox="0 0 432 167" aria-label="Kampanya dönüşümü ve ROAS">
      {[0,.25,.5,.75,1].map(v=><g key={v} aria-hidden="true">
        <line x1="52" x2="412" y1={y(v*max)} y2={y(v*max)}/><text x="46" y={y(v*max)+4} textAnchor="end">{format(v*max,'multiple')}</text>
        <text x={x(v)} y="153" textAnchor="middle">{format(v,'percent')}</text>
      </g>)}
      {points.map(row=><circle role="button" tabIndex={0} key={row.id} data-channel={row.channel} cx={x(row.rate!)} cy={y(row.finance!.roas!)}
        r={Math.max(3,15*Math.sqrt((row.deliveries??0)/peak))} aria-label={row.name+' · '+format(row.rate,'percent')+' · '+format(row.finance!.roas!,'multiple')}
        onClick={()=>onOpen(row.id)} onFocus={()=>setHover(row)} onBlur={()=>setHover(undefined)} onMouseEnter={()=>setHover(row)} onMouseLeave={()=>setHover(undefined)}
        onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onOpen(row.id)}}}/>)}
    </svg><p className="supporting-text">X · dönüşüm oranı · Mürdüm uygulama, mercan e-posta</p>
    {hover&&<p role="tooltip">{hover.name} · {format(hover.deliveries)} teslim · {format(hover.finance?.roas??null,'multiple')}</p>}
  </>
}
