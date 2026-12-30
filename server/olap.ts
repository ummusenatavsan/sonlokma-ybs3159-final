import {readOverviewRange,localDay,demoAnalysisAsOf} from './overviewDates.ts'
import {group,timestamp} from './rfm.ts'
import type {Staff,Tables} from './demoStaff.ts'
import type {Ticket} from '../src/domain/support.ts'
import type {PivotMeta,PivotQuery,PivotResult} from '../src/domain/decisionLab.ts'

const day=86400000
const text=(v:unknown)=>typeof v==='string'?v:''
const sum=(v:number[])=>v.reduce((a,b)=>a+b,0)
const ratio=(n:number,d:number)=>d?n/d:null
const hour=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',hourCycle:'h23'})
const weekdays=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi']
const statuses:Record<string,string>={reserved:'Ayrılmış',delivered:'Teslim edildi',canceled:'İptal',no_show:'Teslim alınmadı',open:'Açık',in_progress:'İşlemde',resolved:'Çözümlendi',
 published:'Yayında',allocated:'Ayrılmış',withdrawn:'Çekildi'}
const dims:Record<string,string>={year:'Yıl',quarter:'Çeyrek',month:'Ay',week:'Hafta başlangıcı',day:'Gün',weekday:'Haftanın günü',hour:'Saat',
 business:'İşletme',category:'Kategori',package:'Paket',kind:'Tür',status:'Durum',priority:'Öncelik'}
const measurements:Record<string,[string,string]>={reservations:['Rezervasyon','count'],delivered:['Teslim edilen rezervasyon','count'],
 physical:['Teslim edilen fiziksel paket','count'],canceled:['İptal','count'],noShow:['Teslim alınmadı','count'],
 cancelRate:['İptal oranı','ratio'],success:['Teslim başarı oranı','ratio'],students:['Benzersiz öğrenci','count'],
 gross:['Standart işlem hacmi','money'],fee:['Platform komisyonu','money'],partner:['İşletme payı','money'],average:['Ortalama ücretli işlem','money'],
 tickets:['Destek talebi','count'],sla:['İlk yanıt SLA başarısı','ratio'],funded:['Finanse edilen fiziksel paket','count'],
 fundedAmount:['Gönüllü katkısı','money'],suspendedDelivered:['Askıda teslim edilen paket','count']}
type Fact={date:number;dimensions:Record<string,string>;id:string;student?:string;physical?:number;gross?:number;fee?:number;
  delivered?:boolean;canceled?:boolean;noShow?:boolean;measured?:boolean;met?:boolean;funded?:boolean;contribution?:string;amount?:number}
function dateDims(ms:number){
  const value=localDay(ms),year=value.slice(0,4),month=value.slice(0,7)
  const weekday=new Date(value+'T00:00:00Z').getUTCDay()
  return {year,quarter:year+' Ç'+Math.ceil(Number(value.slice(5,7))/3),month,week:localDay(ms-((weekday+6)%7)*day),day:value,
    weekday:weekdays[weekday],hour:hour.format(new Date(ms))}
}
export function createOlap(t:Tables,asOf=demoAnalysisAsOf,ticketFacts:((staff:Staff,p:URLSearchParams)=>Ticket[])=()=>[]){
  const items=group(t.reservation_items,'reservation_id'),events=group(t.reservation_status_events,'reservation_id')
  const packs=new Map(t.packages.map(row=>[row.id,row])),businesses=new Map(t.businesses.map(row=>[row.id,text(row.name)]))
  const payments=group(t.contribution_payment_records,'contribution_id'),unitEvents=group(t.suspended_package_events,'unit_id')
  const contributions=new Map(t.suspended_contributions.map(row=>[row.id,row]))
  const timeKeys=['year','quarter','month','week','day','weekday','hour']
  const adminOnly=['gross','fee','partner','average','fundedAmount']
  function contract(actor:Staff){
    const isAdmin=actor.role==='ADMIN'
    const result:PivotMeta['facts']=[]
    const add=(id:string,label:string,dimension:string[],measure:string[])=>result.push({id,label,
      dimensions:[...timeKeys,...dimension].map(key=>({id:key,label:dims[key]})),
      measures:measure.filter(key=>isAdmin||!adminOnly.includes(key)).map(key=>({id:key,label:measurements[key][0],unit:measurements[key][1]})),values:{}})
    if(actor.role!=='SUPPORT'){
      add('reservation','Rezervasyonlar',['business','category','package','kind','status'],['reservations','delivered','physical','canceled','noShow','cancelRate','success','students'])
      if(isAdmin)add('finance','Standart finans',['business','category','package'],['gross','fee','partner','average','students'])
      add('suspended','Askıda fiziksel birimler',['business','category','package','status'],['funded','fundedAmount','suspendedDelivered'])
    }
    if(actor.role!=='MARKETING')add('support','Destek vakaları',['category','priority','status'],['tickets','sla'])
    return result
  }
  function readFacts(actor:Staff,fact:string,p:URLSearchParams,start:number,end:number):Fact[]{
    const inPeriod=(ms:number)=>ms>=start&&ms<end
    if(fact==='support')return ticketFacts(actor,p).flatMap(row=>{
      const ms=timestamp(row.opened)
      return inPeriod(ms)?[{id:row.id,date:ms,dimensions:{...dateDims(ms),category:row.category,priority:row.priority,status:statuses[row.status]},
        measured:['on_time','late','overdue'].includes(row.sla)&&inPeriod(timestamp(row.due)),met:row.sla==='on_time'}]:[]
    })
    if(fact==='suspended')return t.suspended_package_units.flatMap(row=>{
      const gift=contributions.get(row.contribution_id)
      const paid=(payments.get(row.contribution_id)??[]).filter(x=>['paid','simulated_paid'].includes(text(x.status))&&Number(x.amount_kurus)>0&&timestamp(x.occurred_at)<end)
        .sort((a,b)=>timestamp(a.occurred_at)-timestamp(b.occurred_at))[0]
      const ms=timestamp(paid?.occurred_at)
      if(!inPeriod(ms))return []
      const unit=(unitEvents.get(row.id)??[]).filter(x=>timestamp(x.occurred_at)<end).sort((a,b)=>timestamp(b.occurred_at)-timestamp(a.occurred_at))
      const pkg=packs.get(row.package_id)
      const state=text(unit[0]?.event_kind)
      return [{id:text(row.id),date:ms,dimensions:{...dateDims(ms),business:businesses.get(pkg?.business_id)??'Bilinmiyor',
        category:text(pkg?.category),package:text(pkg?.name),status:statuses[state]??({'republished':'Yayında','reserved':'Ayrılmış','payment_simulated':'Yayın kanıtı eksik'}[state]??'Durum kanıtı eksik')},
        funded:Boolean(gift),amount:Number(paid?.amount_kurus),contribution:text(row.contribution_id),
        delivered:(t.suspended_package_allocations.some(a=>a.unit_id===row.id&&a.outcome==='delivered'&&timestamp(a.ended_at)<end))}]
    })
    return t.reservations.flatMap(row=>{
      const history=events.get(row.id)??[],lines=items.get(row.id)??[]
      const valid=history.filter(x=>timestamp(x.occurred_at)<end).sort((a,b)=>timestamp(b.occurred_at)-timestamp(a.occurred_at))
      const deliveredEvent=valid.find(x=>x.status==='delivered')
      const ms=fact==='finance'?timestamp(deliveredEvent?.occurred_at):timestamp(row.booked_at)
      if(!inPeriod(ms))return []
      const complete=end===Date.parse(asOf)
      const state=text(complete?row.current_status:valid[0]?.status)
      const gross=deliveredEvent&&row.kind==='standard'?sum(lines.map(x=>Math.max(0,Number(x.unit_price_kurus)||0)*Math.max(0,Number(x.delivered_quantity)||0))):0
      if(fact==='finance'&&gross<=0)return []
      const category=[...new Set(lines.map(x=>text(packs.get(x.package_id)?.category)).filter(Boolean))]
      const pkg=[...new Set(lines.map(x=>text(packs.get(x.package_id)?.name)).filter(Boolean))]
      return [{id:text(row.id),date:ms,student:text(row.student_id),dimensions:{...dateDims(ms),business:businesses.get(row.business_id)??'Bilinmiyor',
        category:category.length>1?'Birden çok kategori':category[0]??'Bilinmiyor',package:pkg.length>1?'Birden çok paket':pkg[0]??'Bilinmiyor',
        kind:row.kind==='standard'?'Standart':'Askıda',status:statuses[state]??'Durum kanıtı eksik'},gross,
        fee:Math.floor((gross*15+50)/100),physical:deliveredEvent?sum(lines.map(x=>Number(x.delivered_quantity)||0)):0,
        delivered:state==='delivered',canceled:state==='canceled',noShow:state==='no_show'}]
    })
  }
  function calculate(rows:Fact[],keys:string[]){
    const delivered=rows.filter(x=>x.delivered).length,canceled=rows.filter(x=>x.canceled).length,noShow=rows.filter(x=>x.noShow).length
    const gross=sum(rows.map(x=>x.gross??0)),fee=sum(rows.map(x=>x.fee??0))
    const values:Record<string,number|null>={reservations:rows.length,delivered,canceled,noShow,physical:sum(rows.map(x=>x.physical??0)),
      cancelRate:ratio(canceled,rows.length),success:ratio(delivered,delivered+canceled+noShow),students:new Set(rows.map(x=>x.student).filter(Boolean)).size,
      gross,fee,partner:gross-fee,average:ratio(gross,rows.length),funded:rows.filter(x=>x.funded).length,
      fundedAmount:sum([...new Map(rows.map(x=>[x.contribution,x.amount??0])).values()]),
      suspendedDelivered:delivered,tickets:rows.length,sla:ratio(rows.filter(x=>x.measured&&x.met).length,rows.filter(x=>x.measured).length)}
    return Object.fromEntries(keys.map(key=>[key,values[key]]))
  }
  function metadata(actor:Staff):PivotMeta{
    const facts=contract(actor)
    const range=readOverviewRange(new URLSearchParams(),asOf)!.range
    for(const fact of facts){
      const rows=readFacts(actor,fact.id,new URLSearchParams(),range.start,range.end)
      for(const dim of fact.dimensions){
        const counts=new Map<string,number>()
        for(const row of rows){const value=row.dimensions[dim.id];if(value)counts.set(value,(counts.get(value)??0)+1)}
        fact.values[dim.id]=[...counts].filter(([,n])=>actor.role!=='MARKETING'||n>=5).map(([key])=>key).sort()
      }
    }
    const spec:[string,string,string,string,string[]][]=[
      ['Aylık kategori talebi','reservation','month','category',['reservations']],
      ['İşletme operasyonu','reservation','business','status',['reservations','success']],
      ['Standart ve askıda','reservation','month','kind',['reservations']],
      ['İşletme finansı','finance','business','month',['gross','fee']],
      ['Destek kategorisi ve öncelik','support','category','priority',['tickets','sla']],
      ['Askıda dönem ve durum','suspended','month','status',['funded','suspendedDelivered']],
    ]
    return {facts,templates:spec.filter(([,id])=>facts.some(f=>f.id===id)).map(([label,fact,rows,columns,measures])=>
      ({label,query:{fact,rows,columns,depth:'',measures,filters:{}}}))}
  }
  function query(actor:Staff,body:unknown):{status:number;result?:PivotResult;error?:string}{
    const bad=(error:string,status=400)=>({status,error})
    if(!body||typeof body!=='object'||Array.isArray(body))return bad('Sorgu nesnesi gerekli.')
    const q=body as PivotQuery,definition=contract(actor).find(f=>f.id===q.fact)
    if(!definition)return bad('Analiz kümesine erişilemez.',403)
    const known=(id:string)=>definition.dimensions.some(d=>d.id===id)
    const axes=[q.rows,q.columns,q.depth].filter(Boolean)
    if(!q.rows||[q.rows,q.columns,q.depth].some(value=>typeof value!=='string')||axes.some(d=>!known(d))||new Set(axes).size!==axes.length||
      !Array.isArray(q.measures)||!q.measures.length||q.measures.length>3||new Set(q.measures).size!==q.measures.length||
      !q.filters||typeof q.filters!=='object'||Array.isArray(q.filters)||Object.keys(q.filters).length>4||
      Object.entries(q.filters).some(([k,v])=>!known(k)||typeof v!=='string'||v.length>120)||
      (q.sort!==undefined&&!['label','value'].includes(q.sort)))return bad('Boyut, filtre veya ölçü sınırını kontrol edin.')
    if(q.measures.some(key=>!definition.measures.some(row=>row.id===key)))return bad('Ölçüye erişilemez.',403)
    const p=new URLSearchParams()
    if(q.from||q.to){p.set('preset','custom');p.set('from',q.from??'');p.set('to',q.to??'')}
    const range=readOverviewRange(p,asOf)?.range
    if(!range)return bad('Geçerli gözlem dönemi gerekli.')
    const began=Date.now()
    const facts=readFacts(actor,q.fact,p,range.start,range.end).filter(row=>Object.entries(q.filters).every(([key,value])=>row.dimensions[key]===value))
    const rows=[...new Set(facts.map(row=>row.dimensions[q.rows]))].sort()
    const columns=q.columns?[...new Set(facts.map(row=>row.dimensions[q.columns]))].sort():['Toplam']
    const depth=q.depth?[...new Set(facts.map(row=>row.dimensions[q.depth]))].sort():['Tümü']
    if(rows.length*columns.length*depth.length>420||depth.length>10||Date.now()-began>1500)return bad('Sorgu sınırı aşıldı. Dönemi veya eksenleri daraltın.',422)
    const buckets=new Map<string,Fact[]>()
    for(const row of facts){
      const key=JSON.stringify([row.dimensions[q.rows],q.columns?row.dimensions[q.columns]:'Toplam',q.depth?row.dimensions[q.depth]:'Tümü'])
      const set=buckets.get(key);if(set)set.push(row);else buckets.set(key,[row])
    }
    const protectedCell=(n:number)=>actor.role==='MARKETING'&&n>0&&n<5
    const masks=(sample:Fact[])=>protectedCell(sample.length)?Object.fromEntries(q.measures.map(m=>[m,null])):calculate(sample,q.measures)
    if(q.sort==='value'&&actor.role!=='MARKETING'){
      const totals=new Map(rows.map(label=>[label,calculate(facts.filter(row=>row.dimensions[q.rows]===label),q.measures)[q.measures[0]]]))
      rows.sort((a,b)=>(totals.get(b)??-1)-(totals.get(a)??-1))
    }
    const hidden=[...buckets.values()].some(sample=>protectedCell(sample.length))
    const cells=rows.flatMap(row=>columns.flatMap(column=>depth.map(layer=>{
      const sample=buckets.get(JSON.stringify([row,column,layer]))??[]
      return {row,column,depth:layer,count:protectedCell(sample.length)?null:sample.length,values:masks(sample)}
    })))
    const total=hidden?Object.fromEntries(q.measures.map(m=>[m,null])):masks(facts)
    return {status:200,result:{version:'relational-pivot-v1',from:range.from,to:range.to,asOf:new Date(range.end).toISOString(),
      rows,columns,depth,cells,total,axes:{rows:q.rows,columns:q.columns,depth:q.depth},notes:[
        q.fact==='finance'?'Tarih ekseni teslim, finans yalnız ücretli standart işlemler.':q.fact==='suspended'?'Ödeme kohortu; durum kesim anında. Katkı toplamı katkı kimliğiyle tekilleştirilir.':'Tarih ekseni kayıt açılışı, durum kesim anında.',
        ...(hidden?['Küçük pozitif hücreler ve toplam gizlendi.']:[])]}}
  }
  return {metadata,query}
}
