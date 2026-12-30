import { useState } from 'react'
import { weekdays, reservationStates, reservationTypes, type ReservationSummary, type ReservationKind } from '../../domain/reservations'

const nf=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2})
const currency=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'})
export const cash=(value:number|null)=>value===null?'Ölçüm yok':currency.format(value/100)
export const number=(value:number)=>nf.format(value)
export const percent=(part:number,total:number)=>total?'%'+nf.format(100*part/total):'—'
export const date=(value:string)=>new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Istanbul'}).format(new Date(value.length===10?value+'T12:00:00+03:00':value))
export const dateTime=(value:string)=>date(value)+' · '+new Intl.DateTimeFormat('tr-TR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'}).format(new Date(value))
const hour=(value:number)=>String(value).padStart(2,'0')+':00'
const month=new Intl.DateTimeFormat('tr-TR',{month:'short',timeZone:'Europe/Istanbul'})
export function Heat({ values,slot,onSelect,delivery }: {values:number[][];slot:string;onSelect:(value:string)=>void;delivery:boolean}){
  const [focus,setFocus]=useState('')
  const maximum=Math.max(1,...values.flat())
  const total=values.flat().reduce((sum,count)=>sum+count,0)
  function label(value:string){
    const [d,h]=value.split(':').map(Number)
    const count=values[d][h]
    return weekdays[d]+' '+hour(h)+'–'+hour((h+1)%24)+' · '+number(count)+(delivery?' teslim':' rezervasyon')+' · '+percent(count,total)
  }
  return <>
    <div className="res-heat-legend"><span>İstanbul · {delivery?'teslim saati':'ayırtma saati'}</span><span>0 <i aria-hidden="true" /> {number(maximum)}</span></div>
    <div className="res-tooltip" role="status">{focus||slot?label(focus||slot):'Gün ve saat seçin'}</div>
    <p className="supporting-text">24 saati incelemek için tabloyu yatay kaydırabilirsiniz.</p>
    <div className="res-scroll"><table className="res-heat">
      <caption className="sr-only">Hafta günü ve yerel saat yoğunluğu</caption>
      <thead><tr><th scope="col">Gün</th>{values[0].map((_,h)=><th scope="col" key={h}>{h%3===0?String(h).padStart(2,'0'):<span className="sr-only">{hour(h)}</span>}</th>)}</tr></thead>
      <tbody>{values.map((row,d)=><tr key={d}><th scope="row">{weekdays[d]}</th>{row.map((value,h)=>{
        const id=d+':'+h
        return <td key={h}><button type="button" aria-label={label(id)} aria-pressed={slot===id}
          style={{background:value?'color-mix(in srgb, var(--plum) '+(17+value/maximum*78)+'%, var(--cream))':'var(--surface-soft)'}}
          onClick={()=>onSelect(id)} onFocus={()=>setFocus(id)} onBlur={()=>setFocus('')}
          onMouseEnter={()=>setFocus(id)} onMouseLeave={()=>setFocus('')}
          onKeyDown={event=>{
            const diff:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-24,ArrowDown:24}
            if(event.key==='Escape')setFocus('')
            if(!Object.hasOwn(diff,event.key))return
            event.preventDefault()
            const button=event.currentTarget
            const buttons=button.closest('tbody')?.querySelectorAll('button')
            buttons?.[Math.max(0,Math.min(167,d*24+h+diff[event.key]))]?.focus()
          }}>{value>0&&<span aria-hidden="true" className="sr-only">{value}</span>}</button></td>
      })}</tr>)}</tbody>
    </table></div>
  </>
}
export function Trend({ values,onSelect }: {values:ReservationSummary['trend'];onSelect:(from:string,to:string)=>void}){
  const [visible,setVisible]=useState<ReservationKind[]>(['standard','suspended'])
  const [focus,setFocus]=useState<number>()
  const max=Math.max(1,...values.map(row=>visible.reduce((sum,type)=>sum+row[type],0)))
  const label=(row:typeof values[number])=>date(row.from)+' – '+date(row.to)+' · '+visible.map(type=>reservationTypes[type]+' '+number(row[type])).join(' · ')
  return <><div className="res-legend">{(['standard','suspended'] as const).map(type=><button type="button" key={type} data-kind={type}
    aria-pressed={visible.includes(type)} onClick={()=>setVisible(items=>items.includes(type)?items.length>1?items.filter(item=>item!==type):items:[...items,type])}>
    <i aria-hidden="true"/>{reservationTypes[type]}</button>)}</div>
    <p className="res-tooltip" role="status">{focus===undefined?'Dönem sütununu seçin':label(values[focus])}</p>
    <div className="res-trend-frame"><div className="res-trend-axis" aria-label="Rezervasyon adedi"><span>{number(max)}</span><span>{number(Math.floor(max/2))}</span><span>0</span></div>
    <div className="res-trend-scroll"><div className="res-trend" style={{gridTemplateColumns:'repeat('+values.length+',minmax(32px,1fr))'}}>
      {values.map((row,i)=><button type="button" key={row.from} aria-label={label(row)}
        onFocus={()=>setFocus(i)} onBlur={()=>setFocus(undefined)} onMouseEnter={()=>setFocus(i)} onMouseLeave={()=>setFocus(undefined)}
        onClick={()=>onSelect(row.from,row.to)}>
        <span className="res-stack" aria-hidden="true">{(['standard','suspended'] as const).filter(type=>visible.includes(type)).map(type=>
          <i data-kind={type} key={type} style={{height:100*row[type]/max+'%'}}/>)}</span>
        <small>{row.from.endsWith('-01')&&row.from.slice(0,7)===row.to.slice(0,7)?month.format(new Date(row.from+'T12:00:00+03:00')):row.from.slice(5).split('-').reverse().join('.')}</small>
      </button>)}</div></div></div>
  </>
}
export function Comparison({ data }: {data:ReservationSummary['byType']}){
  const [mode,setMode]=useState<'all'|ReservationKind>('all')
  const states=Object.keys(reservationStates) as (keyof typeof reservationStates)[]
  return <><div className="res-legend">{(['all','standard','suspended'] as const).map(item=><button key={item} type="button"
    aria-pressed={mode===item} onClick={()=>setMode(item)}>{item==='all'?'Tümü':reservationTypes[item]}</button>)}</div>
    {data.filter(row=>mode==='all'||mode===row.kind).map(row=><div className="res-compare" key={row.kind}>
      <strong>{reservationTypes[row.kind]} · {number(row.count)}</strong>
      <div className="res-percent-bar" aria-hidden="true">{states.map(state=><i key={state} data-state={state}
        style={{width:row.count?row.states[state]/row.count*100+'%':'0%'}} />)}</div>
      <ul>{states.filter(state=>state!=='unknown'||row.states.unknown>0).map(state=><li key={state} data-state={state}>
        <i aria-hidden="true"/>{reservationStates[state]} <strong>{number(row.states[state])} · {percent(row.states[state],row.count)}</strong></li>)}</ul>
    </div>)}
  </>
}
export function Pareto({ causes,actors }: {causes:ReservationSummary['causes'];actors:ReservationSummary['actors']}){
  const [byActor,setByActor]=useState(false)
  const [focus,setFocus]=useState<number>()
  const rows=byActor?actors:causes
  const total=rows.reduce((sum,row)=>sum+row.count,0)
  const cumulative=rows.map((_,i)=>rows.slice(0,i+1).reduce((sum,row)=>sum+row.count,0))
  const highest=Math.max(1,...rows.map(row=>row.count))
  const focusRow=focus===undefined?undefined:rows[focus]
  return <><div className="res-legend"><button type="button" aria-pressed={!byActor} onClick={()=>{setByActor(false);setFocus(undefined)}}>Neden</button>
    <button type="button" aria-pressed={byActor} onClick={()=>{setByActor(true);setFocus(undefined)}}>İptal eden taraf</button></div>
    {!total?<p className="supporting-text">Bu kapsamda iptal yok.</p>:<>
      {rows.length<=2?<ul className="res-cause-comparison">{rows.map(row=><li key={row.label}><span>{row.label} · {number(row.count)}</span>
        <meter aria-label={row.label} min={0} max={highest} value={row.count}/></li>)}</ul>:
      <svg className="res-pareto" viewBox="0 0 430 135" aria-label="İptal adedi ve kümülatif pay">
        <text x="0" y="22">{number(highest)}</text><text x="0" y="110">0</text>
        <text x="395" y="22">%100</text><text x="395" y="110">%0</text>
        {rows.map((row,i)=><rect key={row.label} x={35+(350/rows.length)*i} y={109-80*row.count/highest} width={Math.min(65,310/rows.length)}
          height={80*row.count/highest} rx="5" data-focus={focus===i}/>)}
        <polyline points={cumulative.map((v,i)=>(35+350/rows.length*i+Math.min(65,310/rows.length)/2)+','+(109-v/total*87)).join(' ')} />
      </svg>}
      <p className="res-tooltip" role="status">{focusRow&&focus!==undefined?focusRow.label+' · '+number(focusRow.count)+' · '+percent(focusRow.count,total)+' · kümülatif '+percent(cumulative[focus],total):rows.length<=2?'İptal adetleri':'Sütun · adet / çizgi · kümülatif pay'}</p>
      <table className="res-table"><caption className="sr-only">İptal Pareto verisi</caption><thead><tr><th>{byActor?'Taraf':'Neden'}</th><th>Adet</th><th>Pay</th><th>Kümülatif</th></tr></thead>
        <tbody>{rows.map((row,i)=><tr key={row.label}><th scope="row"><button className="text-action" type="button" onFocus={()=>setFocus(i)}
          onMouseEnter={()=>setFocus(i)} onClick={()=>setFocus(i)}>{row.label}</button></th>
          <td>{row.count}</td><td>{percent(row.count,total)}</td><td>{percent(cumulative[i],total)}</td></tr>)}</tbody></table>
    </>}
  </>
}
