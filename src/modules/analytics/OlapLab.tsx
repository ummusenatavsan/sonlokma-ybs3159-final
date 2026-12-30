import { useEffect,useState } from 'react'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { ErrorState,SkeletonLoader } from '../../components/ui/Feedback'
import { useDemoQuery } from '../students/useStudentsQuery'
import type { PivotMeta,PivotQuery,PivotResult } from '../../domain/decisionLab'
import { readable,requestLab } from './DecisionLab'

const up:Record<string,string>={day:'month',month:'quarter',quarter:'year',week:'year',hour:'day'}
const down:Record<string,string>={year:'quarter',quarter:'month',month:'day',week:'day',day:'hour'}
export function OlapLab({canExport,canSortValue}:{canExport:boolean;canSortValue:boolean}){
  const meta=useDemoQuery<PivotMeta>('/api/demo/analytics/olap/metadata')
  const [request,setRequest]=useState<PivotQuery>(),[filterDimension,setFilterDimension]=useState(''),[filterValue,setFilterValue]=useState('')
  const [page,setPage]=useState(0),[layer,setLayer]=useState(''),[chart,setChart]=useState('bars')
  const [cube,setCube]=useState(false),[mode,setMode]=useState('query'),[error,setError]=useState('')
  const [selected,setSelected]=useState<PivotResult['cells'][number]>()
  const [result,setResult]=useState<{key:string;data?:PivotResult;error?:string}>()
  const metadata=meta.result?.data
  const q=request??metadata?.templates[0]?.query
  const key=JSON.stringify(q??null)
  useEffect(()=>{
    if(key==='null')return
    const ctrl=new AbortController()
    const timer=window.setTimeout(()=>{
      void requestLab('olap/'+mode,JSON.parse(key),ctrl.signal).then(res=>res.json()).then((data:PivotResult)=>{
        if(!ctrl.signal.aborted)setResult({key,data})
      }).catch(error=>{if(!ctrl.signal.aborted)setResult({key,error:error.message})})
    },130)
    return ()=>{window.clearTimeout(timer);ctrl.abort()}
  },[key,mode])
  if(!meta.result)return <SkeletonLoader label="Analiz tanımları yükleniyor"/>
  if(meta.result.error)return <ErrorState message={meta.result.error} onRetry={meta.retry}/>
  const fact=metadata?.facts.find(row=>row.id===q?.fact)
  if(!q||!fact||!metadata)return null
  const active=result?.key===key?result:undefined,data=active?.data
  const axis=(name:string)=>fact.dimensions.find(row=>row.id===name)?.label??'Tümü'
  const metric=(id:string)=>fact.measures.find(row=>row.id===id)
  function change(next:Partial<PivotQuery>,nextMode='query'){
    setPage(0);setLayer('');setMode(nextMode);setRequest({...q!,...next});setSelected(undefined)
  }
  function applyFilter(key:string,value:string){if(!key||!value)return;change({filters:{...q!.filters,[key]:value}})}
  function drill(row:PivotResult['cells'][number]){
    const field=q!.rows,next=down[field]
    if(next&&next!==q!.columns&&next!==q!.depth)change({rows:next,filters:{...q!.filters,[field]:row.row}},'drilldown')
    else setSelected(row)
  }
  function roll(){
    const prev=up[q!.rows]
    if(!prev||[q!.columns,q!.depth].includes(prev))return
    const filters={...q!.filters}
    delete filters[prev];delete filters[q!.rows]
    change({rows:prev,filters})
  }
  async function download(){
    setError('')
    try{
      const response=await requestLab('olap/export',q!)
      const url=URL.createObjectURL(await response.blob()),link=document.createElement('a')
      link.href=url;link.download='sonlokma-olap.csv';link.click();URL.revokeObjectURL(url)
    }catch(e){setError(e instanceof Error?e.message:'Dışa aktarma başarısız.')}
  }
  const options=(current:string)=><>{fact.dimensions.filter(dim=>![q.rows,q.columns,q.depth].includes(dim.id)||dim.id===current).map(dim=><option key={dim.id} value={dim.id}>{dim.label}</option>)}</>
  const layerValue=layer||data?.depth[0]
  const shown=data?.cells.filter(cell=>cell.depth===layerValue)??[]
  const first=q.measures[0],unit=metric(first)?.unit??'count'
  const lines=['year','quarter','month','week','day','hour'].includes(q.rows)
  const diagram=chart==='line'&&!lines?'bars':chart
  return <div className="lab-layout">
    <section className="card lab-panel"><h2>Sorgu oluşturucu</h2><label>Hazır analiz<select value="" onChange={e=>{
      const selected=metadata.templates[+e.target.value];if(selected)change(selected.query)
    }}><option value="" disabled>Şablon seçin</option>{metadata.templates.map((row,i)=><option key={row.label} value={i}>{row.label}</option>)}</select></label>
      <label>Analiz kümesi<select value={q.fact} onChange={e=>{
        const next=metadata.templates.find(row=>row.query.fact===e.target.value)
        if(next)change(next.query)
      }}>{metadata.facts.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
      <div className="lab-fields">
        <label>Satır<select value={q.rows} onChange={e=>change({rows:e.target.value})}>{options(q.rows)}</select></label>
        <label>Sütun<select value={q.columns} onChange={e=>change({columns:e.target.value})}><option value="">Yok</option>{options(q.columns)}</select></label>
        <label>Katman<select value={q.depth} onChange={e=>change({depth:e.target.value})}><option value="">Yok</option>{options(q.depth)}</select></label>
        <label>Sıralama<select value={q.sort??'label'} onChange={e=>change({sort:e.target.value as PivotQuery['sort']})}><option value="label">Etiket</option>{canSortValue&&<option value="value">Ölçü</option>}</select></label>
        <label>Başlangıç<input type="date" value={q.from??''} onChange={e=>change({from:e.target.value})}/></label>
        <label>Bitiş<input type="date" value={q.to??''} onChange={e=>change({to:e.target.value})}/></label>
      </div>
      <fieldset className="lab-audience"><legend>Ölçüler · en fazla 3</legend>{fact.measures.map(row=><label key={row.id}>
        <input type="checkbox" checked={q.measures.includes(row.id)} onChange={e=>{
          const values=e.target.checked?[...q.measures,row.id]:q.measures.filter(key=>key!==row.id)
          if(values.length&&values.length<=3)change({measures:values})
        }}/>{row.label}</label>)}</fieldset>
      <div className="lab-fields"><label>Filtre boyutu<select value={filterDimension} onChange={e=>{setFilterDimension(e.target.value);setFilterValue('')}}>
        <option value="">Seçin</option>{fact.dimensions.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
        <label>Filtre değeri<select value={filterValue} onChange={e=>setFilterValue(e.target.value)}><option value="">Seçin</option>
          {fact.values[filterDimension]?.map(value=><option key={value}>{value}</option>)}</select></label></div>
      <div className="an-controls"><button className="button" type="button" disabled={!filterValue||!filterDimension} onClick={()=>applyFilter(filterDimension,filterValue)}>Filtre ekle</button>
        <button className="text-action" type="button" disabled={!Object.keys(q.filters).length} onClick={()=>change({filters:{}})}>Temizle</button></div>
      {Object.entries(q.filters).map(([id,value])=><button className="text-action" type="button" key={id} onClick={()=>{
        const next={...q.filters};delete next[id];change({filters:next})
      }}>{axis(id)} · {value} ×</button>)}
    </section>
    <section className="card lab-panel" aria-label="OLAP pivot ve grafik"><header><h2>Dinamik pivot</h2>
      <div className="an-controls"><button className="text-action" type="button" disabled={!q.columns} onClick={()=>change({rows:q.columns,columns:q.rows})}>Eksenleri değiştir</button>
        <button className="text-action" type="button" disabled={!up[q.rows]||[q.columns,q.depth].includes(up[q.rows])} onClick={roll}>Üst düzeye çık</button>
        {canExport&&<button className="text-action" type="button" disabled={!data} onClick={()=>void download()}>CSV indir</button>}</div></header>
      {error&&<ErrorState message={error}/>}
      {!active&&<SkeletonLoader label="Pivot hesaplanıyor"/>}
      {active?.error&&<ErrorState message={active.error}/>}
      {data&&<>
        <p className="supporting-text">{data.from} – {data.to} · {axis(q.rows)} × {axis(q.columns)}</p>
        {q.depth&&<div className="an-controls"><label>Katman görünümü<select value={layerValue} onChange={e=>setLayer(e.target.value)}>
          {data.depth.map(value=><option key={value}>{value}</option>)}</select></label>
          {q.columns&&data.rows.length*data.columns.length*data.depth.length<=90&&<button className="button button-secondary" type="button" onClick={()=>setCube(true)}>OLAP küpünü aç</button>}</div>}
        <div className="an-scroll lab-pivot"><table><caption>Hücre seçerek zaman ayrıntısına inin veya kapsamı inceleyin.</caption>
          <thead><tr><th scope="col">{axis(q.rows)}</th>{data.columns.map(value=><th scope="col" key={value}>{value}</th>)}</tr></thead>
          <tbody>{data.rows.slice(page*12,page*12+12).map(row=><tr key={row}><th scope="row">{row}</th>{data.columns.map(column=>{
            const cell=shown.find(item=>item.row===row&&item.column===column)
            return <td key={column}>{cell&&<button className="text-action" type="button" onClick={()=>drill(cell)}>
              {q.measures.map(id=><span key={id}>{q.measures.length>1?metric(id)?.label+' ':''}{readable(cell.values[id],metric(id)?.unit??'count')}</span>)}</button>}</td>
          })}</tr>)}</tbody></table></div>
        <div className="an-controls"><button className="text-action" type="button" disabled={!page} onClick={()=>setPage(page-1)}>Önceki</button>
          <button className="text-action" type="button" disabled={(page+1)*12>=data.rows.length} onClick={()=>setPage(page+1)}>Sonraki</button></div>
        <div className="lab-results">{q.measures.map(id=><article key={id}><h3>{metric(id)?.label} · genel</h3>
          <strong>{readable(data.total[id],metric(id)?.unit??'count')}</strong></article>)}</div>
        <div className="an-controls"><label>Grafik türü<select value={diagram} onChange={e=>setChart(e.target.value)}><option value="bars">Yatay çubuk</option>
          <option value="columns">Sütun</option><option value="heat">Isı haritası</option>{lines&&<option value="line">Çizgi</option>}</select></label></div>
        <PivotChart cells={shown.slice(0,32)} measure={first} unit={unit} kind={diagram} onPick={drill}/>
        {data.notes.map(note=><p className="supporting-text" key={note}>{note}</p>)}
      </>}
    </section>
    <ChartFocusDialog title={selected?selected.row+' · '+selected.column:'Pivot hücresi'} open={Boolean(selected)&&!cube} onClose={()=>setSelected(undefined)}>
      {selected&&<><p>{selected.depth} · {selected.count??'Gizli'} kayıt</p>{q.measures.map(id=><p key={id}>{metric(id)?.label} · {readable(selected.values[id],metric(id)?.unit??'count')}</p>)}
        <button className="button" type="button" onClick={()=>applyFilter(q.rows,selected.row)}>Bu değere filtrele</button></>}
    </ChartFocusDialog>
    <ChartFocusDialog title="OLAP görsel küpü" open={cube} onClose={()=>{setCube(false);setSelected(undefined)}}>
      {data&&<PivotCube data={data} measure={first} unit={unit} names={[axis(q.rows),axis(q.columns),axis(q.depth)]}/>}
    </ChartFocusDialog>
  </div>
}

function PivotChart({cells,measure,unit,kind,onPick}:{cells:PivotResult['cells'];measure:string;unit:string;kind:string;onPick:(row:PivotResult['cells'][number])=>void}){
  const valid=cells.filter(row=>row.values[measure]!==null)
  const max=Math.max(1e-9,...valid.map(row=>row.values[measure]!))
  if(!valid.length)return <p>Grafiğe uygun görünür hücre yok.</p>
  if(kind==='line'){
    const series=[...new Set(valid.map(row=>row.column))]
    return <svg className="pred-chart" viewBox="0 0 480 180" aria-label="Pivot zaman çizgisi">
      {series.map((column,i)=>{
        const rows=valid.filter(cell=>cell.column===column)
        const path=rows.map((row,j)=>[30+j*410/Math.max(1,rows.length-1),150-row.values[measure]!*125/max])
        return <g key={column}><polyline points={path.map(point=>point.join(',')).join(' ')} fill="none" stroke={['#4a2848','#c4422a','#ab5d25'][i%3]} strokeWidth="2"/>
          {rows.map((row,j)=><circle key={row.row} cx={path[j][0]} cy={path[j][1]} r="5" fill="#4a2848" role="button" tabIndex={0}
            aria-label={row.row+' '+row.column+' '+readable(row.values[measure],unit)} onClick={()=>onPick(row)}
            onKeyDown={e=>{if(e.key==='Enter')onPick(row)}}/>)}</g>
      })}</svg>
  }
  return <div className="lab-chart" data-kind={kind}>{valid.map(row=><button key={row.row+'|'+row.column} type="button"
    title={row.row+' · '+row.column+' · '+readable(row.values[measure],unit)} onClick={()=>onPick(row)}
    style={kind==='heat'?{backgroundColor:'rgba(126,72,117,'+(.08+.40*row.values[measure]!/max)+')'}:undefined}>
    <span>{row.row} · {row.column}</span><strong>{readable(row.values[measure],unit)}</strong>
    {kind!=='heat'&&<meter min={0} max={max} value={row.values[measure]!} aria-label={row.row+' '+row.column}/>}</button>)}</div>
}

function PivotCube({data,measure,unit,names}:{data:PivotResult;measure:string;unit:string;names:string[]}){
  const [yaw,setYaw]=useState(32),[zoom,setZoom]=useState(1),[flat,setFlat]=useState(false),[cell,setCell]=useState<PivotResult['cells'][number]>()
  const [drag,setDrag]=useState<{x:number;yaw:number}|null>(null)
  const valid=data.cells.filter(point=>point.values[measure]!==null&&point.count)
  const max=Math.max(1e-9,...valid.map(row=>row.values[measure]!))
  const pos=(a:number,b:number,c:number)=>{
    const angle=yaw*Math.PI/180
    return {x:200+zoom*54*(a*Math.cos(angle)+c*Math.sin(angle)),y:120-zoom*46*(b+.45*(c*Math.cos(angle)-a*Math.sin(angle)))}
  }
  const norm=(index:number,length:number)=>length<2?0:(index/(length-1)-.5)*3
  const edges:[number[],number[]][]=[]
  for(const a of [-1.5,1.5])for(const b of [-1.5,1.5])edges.push([[a,b,-1.5],[a,b,1.5]],[[a,-1.5,b],[a,1.5,b]],[[-1.5,a,b],[1.5,a,b]])
  return <><div className="an-controls"><label>Döndür<input type="range" min="-180" max="180" value={yaw} onChange={e=>setYaw(+e.target.value)}/></label>
    <label>Yakınlaştır<input type="range" min=".6" max="1.3" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    <button className="text-action" type="button" onClick={()=>setFlat(!flat)}>{flat?'Küpe dön':'2B veri tablosu'}</button></div>
    <p className="supporting-text">X · {names[0]} | Y · {names[1]} | Z · {names[2]}</p>
    {flat?<div className="an-scroll lab-pivot"><table><thead><tr>{[...names,'Ölçü'].map(name=><th key={name}>{name}</th>)}</tr></thead>
      <tbody>{valid.map(row=><tr key={JSON.stringify([row.row,row.column,row.depth])}><th>{row.row}</th><td>{row.column}</td><td>{row.depth}</td>
        <td>{readable(row.values[measure],unit)}</td></tr>)}</tbody></table></div>:
      <svg className="an-cube pred-interactive-cube" viewBox="0 0 400 250" aria-label="Üç boyutlu OLAP verisi"
        onPointerDown={e=>{if(!(e.target instanceof SVGCircleElement)){setDrag({x:e.clientX,yaw});e.currentTarget.setPointerCapture(e.pointerId)}}}
        onPointerMove={e=>{if(drag)setYaw(((drag.yaw+e.clientX-drag.x+540)%360)-180)}} onPointerUp={()=>setDrag(null)} onPointerCancel={()=>setDrag(null)}>
        {edges.map(([a,b],i)=>{const p=pos(a[0],a[1],a[2]),q=pos(b[0],b[1],b[2]);return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y}/>})}
        {valid.map(row=>{
          const {x,y}=pos(norm(data.rows.indexOf(row.row),data.rows.length),norm(data.columns.indexOf(row.column),data.columns.length),norm(data.depth.indexOf(row.depth),data.depth.length))
          const label=row.row+' · '+row.column+' · '+row.depth+' · '+readable(row.values[measure],unit)
          return <circle key={label} cx={x} cy={y} r={4+Math.sqrt(row.values[measure]!/max)*10} fill={row===cell?'#c4422a':'#4a2848'} role="button"
            tabIndex={0} aria-label={label} onClick={()=>setCell(row)} onKeyDown={e=>{if(e.key==='Enter')setCell(row)}}><title>{label}</title></circle>
        })}
      </svg>}
    {cell&&<p role="status">{cell.row} · {cell.column} · {cell.depth} · {readable(cell.values[measure],unit)}</p>}</>
}
