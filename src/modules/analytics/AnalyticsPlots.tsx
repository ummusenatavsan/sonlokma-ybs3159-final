import { useRef,useState } from 'react'
import { segments,type Analytics,type Cell,type Cohort } from '../../domain/analytics'
const colors=['#4a2848','#826181','#a34832','#9b571e','#655489','#3f6757','#895776','#7f4b2e']
export const number=(n:number|null)=>n===null?'—':new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1}).format(n)
export const pct=(n:number|null)=>n===null?'—':number(n*100)+'%'
export const tl=(n:number|null)=>n===null?'—':new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(n/100)
export const monthLabel=(m:string)=>new Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric',timeZone:'Europe/Istanbul'}).format(new Date(m+'-01T12:00:00+03:00'))

export function Matrix({data,onPick}:{data:Analytics;onPick:(cell:Cell)=>void}){
  const max=Math.max(1,...data.cells.map(row=>row.count??0))
  return <table className="an-matrix"><caption>Yakınlık × sıklık · koyu ton daha yoğun · 0 gerçek sıfır · • gizli</caption>
    <thead><tr><th>R / F</th>{[1,2,3,4,5].map(f=><th key={f}>F{f}</th>)}</tr></thead>
    <tbody>{[5,4,3,2,1].map(r=><tr key={r}><th scope="row">R{r}</th>{data.cells.filter(cell=>cell.r===r).map(cell=><td key={cell.f}>
      <button type="button" style={{backgroundColor:'rgba(126,75,118,'+(.06+.50*(cell.count??0)/max)+')'}}
        title={'R'+r+' F'+cell.f+' · '+(cell.count===null?'Gizlenen küçük hücre':cell.count+' öğrenci')} onClick={()=>onPick(cell)}>
        <strong>{cell.count===null?'•':cell.count}</strong><small>{cell.count===null||!data.scope?'—':pct(cell.count/data.scope)}</small>
      </button></td>)}</tr>)}</tbody></table>
}
export function Cube({rows,onPick}:{rows:Cell[];onPick:(cell:Cell)=>void}){
  const [yaw,setYaw]=useState(34),[pitch,setPitch]=useState(20),[zoom,setZoom]=useState(1),[flat,setFlat]=useState(false)
  const [r,setR]=useState(''),[f,setF]=useState(''),[m,setM]=useState(''),[focus,setFocus]=useState<Cell>()
  const [selected,setSelected]=useState<Cell>()
  const drag=useRef<{x:number;y:number;yaw:number;pitch:number}|null>(null)
  const visible=rows.filter(row=>row.count&&(!r||+r===row.r)&&(!f||+f===row.f)&&(!m||+m===row.m))
  const project=(a:number,b:number,c:number)=>{
    const ar=yaw*Math.PI/180,br=pitch*Math.PI/180
    const x=a-3,y=b-3,z=c-3
    const horizontal=Math.cos(ar)*x+Math.sin(ar)*z
    const depth=-Math.sin(ar)*x+Math.cos(ar)*z
    return {x:200+horizontal*42*zoom,y:135-(Math.cos(br)*y+Math.sin(br)*depth)*42*zoom,depth}
  }
  const points=visible.map(row=>({row,...project(row.r,row.f,row.m!)})).sort((a,b)=>a.depth-b.depth)
  const origin=project(1,1,1)
  const edges:[number[],number[]][]=[]
  for(const a of [1,5])for(const b of [1,5]){
    edges.push([[a,b,1],[a,b,5]],[[a,1,b],[a,5,b]],[[1,a,b],[5,a,b]])
  }
  for(const step of [2,3,4]){
    edges.push([[step,1,1],[step,1,5]],[[1,1,step],[5,1,step]],[[step,1,5],[step,5,5]],[[1,step,5],[5,step,5]])
  }
  const pick=(row:Cell)=>{setSelected(row);onPick(row)}
  return <><div className="an-controls">
    {([['R',r,setR],['F',f,setF],['M',m,setM]] as const).map(([label,value,update])=><label key={label}>{label}<select value={value} onChange={event=>update(event.target.value)}>
      <option value="">Tümü</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}
    <button type="button" className="text-action" aria-pressed={flat} onClick={()=>setFlat(!flat)}>{flat?'Küpü göster':'2B veri tablosu'}</button>
  </div>
  {flat?<div className="an-scroll an-cube-table"><table><caption>Filtrelenen RFM kodları</caption>
    <thead><tr><th>Kod</th><th>Segment</th><th>Öğrenci</th></tr></thead><tbody>{visible.map(row=><tr key={''+row.r+row.f+row.m}>
      <th scope="row"><button className="text-action" type="button" onClick={()=>onPick(row)}>{row.r}{row.f}{row.m}</button></th>
      <td>{row.segment?segments[row.segment]:'—'}</td><td>{row.count}</td></tr>)}</tbody></table></div>:<>
    <svg viewBox="0 0 400 270" className="an-cube pred-interactive-cube" aria-label="Üç eksenli RFM dağılımı"
      onPointerDown={e=>{if(e.target instanceof SVGCircleElement)return;drag.current={x:e.clientX,y:e.clientY,yaw,pitch};e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(drag.current){setYaw(((drag.current.yaw+e.clientX-drag.current.x+540)%360)-180);
        setPitch(Math.max(-75,Math.min(75,drag.current.pitch+e.clientY-drag.current.y)))}}}
      onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
      {edges.map(([a,b],i)=>{
        const p=project(a[0],a[1],a[2]),q=project(b[0],b[1],b[2])
        return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={i<12?'an-edge':'an-gridline'}/>
      })}
      {([[5,1,1,'R'],[1,5,1,'F'],[1,1,5,'M']] as const).map(([a,b,c,label])=>{
        const point=project(a,b,c)
        return <g key={label}><line className="an-axis" x1={origin.x} y1={origin.y} x2={point.x} y2={point.y}/>
          {[1,2,3,4,5].map(n=>{const t=project(a===5?n:1,b===5?n:1,c===5?n:1)
            return <g key={n}><circle className="an-tick" cx={t.x} cy={t.y} r="1.5"/>{n!==1&&<text x={t.x+3} y={t.y+10}>{n}</text>}</g>})}
          <text x={point.x+7} y={point.y-6}>{label}</text></g>
      })}
      {points.map(({row,x,y})=><circle key={''+row.r+row.f+row.m} cx={x} cy={y} r={Math.sqrt(row.count!)*2.1} fill={colors[Object.keys(segments).indexOf(row.segment??'champions')]}
        data-selected={selected===row}
        role="button" tabIndex={0} aria-label={'Kod '+row.r+row.f+row.m+' · '+row.count+' öğrenci'}
        onFocus={()=>setFocus(row)} onMouseEnter={()=>setFocus(row)} onMouseLeave={()=>setFocus(undefined)} onBlur={()=>setFocus(undefined)}
        onClick={()=>pick(row)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();pick(row)}}}>
        <title>{row.r}{row.f}{row.m} · {row.count} öğrenci</title></circle>)}
    </svg>
    <p className="supporting-text" role="status">{focus?'Kod '+focus.r+focus.f+focus.m+' · '+focus.count+' öğrenci':visible.length+' dolu RFM hücresi'}</p>
    <div className="an-controls">
      <label>Yatay dönüş<input type="range" min="-180" max="180" value={yaw} onChange={e=>setYaw(+e.target.value)}/></label>
      <label>Dikey dönüş<input type="range" min="-75" max="75" value={pitch} onChange={e=>setPitch(+e.target.value)}/></label>
      <label>Yakınlaştırma<input type="range" min=".55" max="1.45" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
      <button type="button" className="text-action" onClick={()=>{setYaw(34);setPitch(20);setZoom(1);setR('');setF('');setM('')}}>Sıfırla</button>
    </div><div className="an-legend">{Object.values(segments).map((label,i)=><span key={label}><i style={{background:colors[i]}}/>{label}</span>)}</div></>}
  </>
}
export function CohortGrid({rows,counts,onPick}:{rows:Cohort[];counts:boolean;onPick:(month:string)=>void}){
  const cols=Math.max(0,...rows.map(row=>row.cells.length))
  if(!rows.length)return <p>Bu kapsamda gösterilebilir kohort yok.</p>
  return <div className="an-scroll"><table className="an-heat"><caption>Takip ayları yatay kaydırılabilir · * kısmi · — gelecek · • gizli · 0 gerçek sıfır</caption>
    <thead><tr><th scope="col">Başlangıç</th><th scope="col">Öğrenci</th>{Array.from({length:cols},(_,i)=><th key={i}>A{i}</th>)}</tr></thead>
    <tbody>{rows.map(row=><tr key={row.month}><th scope="row"><button className="text-action" type="button" onClick={()=>onPick(row.month)}>{monthLabel(row.month)}</button></th><td>{row.size}</td>
      {row.cells.map(cell=><td key={cell.month}><button type="button" data-partial={cell.partial} className="an-heat-cell"
        style={{backgroundColor:cell.count===null?undefined:'rgba(126,75,118,'+(.08+.43*cell.count/row.size)+')'}}
        title={monthLabel(row.month)+' · '+row.size+' öğrenci · '+monthLabel(cell.month)+' · '+(cell.count===null?'Gözlenmedi veya gizlendi':cell.count+' öğrenci · '+pct(cell.count/row.size))+(cell.partial?' · kısmi':'')}
        onClick={()=>onPick(row.month)}>{cell.count===null?(cell.observed?'•':'—'):counts?cell.count:pct(cell.count/row.size)}{cell.partial?'*':''}</button></td>)}</tr>)}</tbody>
  </table></div>
}
export function Retention({rows}:{rows:Cohort[]}){
  const bottom=126,width=345,height=100,max=Math.max(1,...rows.map(row=>row.cells.length-1))
  return <><svg className="an-line" viewBox="0 0 400 157" aria-label="Seçili kohortların elde tutma eğrileri">
    {[0,.5,1].map(level=><g key={level}><line x1="42" x2="387" y1={bottom-height*level} y2={bottom-height*level}/>
      <text x="2" y={bottom-height*level+4}>{pct(level)}</text></g>)}
    {rows.map((row,i)=><g key={row.month} style={{color:colors[i]}}>
      {row.cells.map((cell,n)=>{
        const x=42+n*width/max,y=bottom-height*(cell.count??0)/row.size
        const previous=row.cells[n-1]
        return cell.count===null?null:<g key={cell.month}>
          {previous?.count!==null&&previous&&<line x1={x-width/max} x2={x} y1={bottom-height*previous.count/row.size} y2={y}
            stroke="currentColor" strokeDasharray={cell.partial?'4 3':undefined}/>}
          <circle cx={x} cy={y} r="4" fill={cell.partial?'white':'currentColor'} stroke="currentColor" tabIndex={0}
            aria-label={monthLabel(row.month)+' A'+n+' '+pct(cell.count/row.size)}><title>{row.month} · A{n} · {pct(cell.count/row.size)}</title></circle>
        </g>
      })}</g>)}
    <text x="42" y="150">A0</text><text x="360" y="150">A{max}</text>
  </svg><div className="an-legend">{rows.map((row,i)=><span key={row.month}><i style={{background:colors[i]}}/>{monthLabel(row.month)}</span>)}</div></>
}
export function Flow({rows,onPick}:{rows:Analytics['flows'];onPick:(row:Analytics['flows'][number])=>void}){
  const [minimum,setMinimum]=useState(1),[table,setTable]=useState(false),[active,setActive]=useState('')
  if(!rows.length)return <p>Karşılaştırılabilir kesim yok.</p>
  const eligible=rows.filter(row=>row.count>=minimum)
  const hidden=rows.filter(row=>row.count<minimum).reduce((sum,row)=>sum+row.count,0)
  const sources=[...new Set(rows.map(row=>row.from))], targets=[...new Set(rows.map(row=>row.to))]
  const total=rows.reduce((sum,row)=>sum+row.count,0),scale=152/total
  const position=(labels:string[],key:'from'|'to')=>{
    let offset=18
    return new Map(labels.map(label=>{
      const y=offset
      offset+=rows.filter(row=>row[key]===label).reduce((sum,row)=>sum+row.count,0)*scale+20
      return [label,y]
    }))
  }
  const left=position(sources,'from'),right=position(targets,'to'), starts=new Map(left),ends=new Map(right)
  const pick=(row:Analytics['flows'][number])=>{setActive(row.from+'|'+row.to);onPick(row)}
  return <><div className="an-controls"><label>En az öğrenci<select value={minimum} onChange={e=>setMinimum(+e.target.value)}>
    {[1,5,10,20].map(value=><option key={value}>{value}</option>)}</select></label>
    <button type="button" className="text-action" onClick={()=>setTable(!table)}>{table?'Akışı göster':'Akış tablosu'}</button>
    {hidden>0&&<span>{hidden} öğrenci filtre dışında</span>}</div>
    {table?<div className="an-scroll"><table><thead><tr><th>Başlangıç</th><th>Bitiş</th><th>Öğrenci</th></tr></thead>
      <tbody>{eligible.map(row=><tr key={row.from+row.to}><th>{row.from}</th><td>{row.to}</td><td>{row.count}</td></tr>)}</tbody></table></div>:
    <svg className="an-flow" viewBox={`0 0 640 ${185+20*Math.max(sources.length,targets.length)}`} aria-label="RFM segment geçiş akışı">
    {rows.map(row=>{
      const thick=row.count*scale,y1=starts.get(row.from)!+thick/2,y2=ends.get(row.to)!+thick/2
      starts.set(row.from,y1+thick/2);ends.set(row.to,y2+thick/2)
      if(row.count<minimum)return null
      const name=row.from+' → '+row.to+' · '+row.count+' · '+pct(row.count/rows.filter(item=>item.from===row.from).reduce((sum,item)=>sum+item.count,0))
      return <path key={name} d={'M157 '+y1+' C278 '+y1+' 365 '+y2+' 486 '+y2} tabIndex={0} role="button" aria-label={name} fill="none"
        data-muted={Boolean(active)&&active!==row.from+'|'+row.to} stroke={colors[sources.indexOf(row.from)%colors.length]} strokeWidth={thick} onClick={()=>pick(row)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(row)}}}><title>{name}</title></path>
    })}
    {sources.map(label=><text x="5" y={left.get(label)!+5} key={label}>{label}</text>)}
    {targets.map(label=><text x="495" y={right.get(label)!+5} key={label}>{label}</text>)}
  </svg>}</>
}
