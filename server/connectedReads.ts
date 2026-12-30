
import type { OverviewPayload } from '../src/domain/overview.ts'
import { scenarioInputs, scenarioNames, type Scenario } from '../src/domain/decisionLab.ts'
import { campaignStates,noRules,type Plan,type DraftEvent } from '../src/domain/marketing.ts'
import { createAnalytics } from './analytics.ts'
import { createBusinesses } from './businesses.ts'
import { permits } from './demoPermissions.ts'
import { labelStaff, type Staff, type Tables } from './demoStaff.ts'
import { staffRoles } from '../src/domain/staffRoles.ts'
import { createMarketing, type ScopedCampaignPerformance } from './marketing.ts'
import { createOlap } from './olap.ts'
import { createOverview } from './overview.ts'
import { createPredictions } from './predictions.ts'
import { createReservations } from './reservations.ts'
import { createRfm, group } from './rfm.ts'
import { createScenarios, scenarioAccess } from './scenarios.ts'
import { createStudents } from './students.ts'
import { createSupport } from './support.ts'
import { createSuspended } from './suspended.ts'

const paths = {
  overview: '/', students: '/ogrenciler', businesses: '/isletmeler', reservations: '/rezervasyonlar',
  marketing: '/pazarlama', support: '/musteri-hizmetleri', suspended: '/askida-paket', analytics: '/analitik',
} as const
export type Area = keyof typeof paths
export type Facts = { asOf: string; tables: Tables; synthetic?: boolean; scopeNote?:string; supportReplyEvidence?:boolean;
  campaignPerformance?:ScopedCampaignPerformance[]; campaignPerformanceError?:boolean }
export type Result = { status:number; body:object|string }
const yes=(body:object|string|null|undefined, missing=400):Result=>body==null ?
  {status:missing,body:{error:missing===404?'Kayıt bulunamadı.':'Filtreyi veya dönemi kontrol edin.'}}:{status:200,body}
const deny:Result={status:403,body:{error:'Bu veri kapsamına erişilemez.'}}
const pending:Result={status:503,body:{error:'Bu işlev için güvenli bağlantı henüz etkin değil.'}}
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
export function connectedArea(path:string):Area|undefined {
  const key=path.split('/')[0]
  return Object.hasOwn(paths,key)?key as Area:undefined
}

export function connectedReadAccess(area:Area, path:string, actor:Staff):Result|undefined {
  if(!permits(actor.role,paths[area],path.endsWith('/export')?'export':'read'))return deny
  if(actor.role!=='MARKETING')return
  if(path.startsWith('analytics/olap/')||path==='analytics/rfm/members')return deny
  if(area!=='overview'&&area!=='marketing')return pending
  if(path==='marketing/audience-preview')return pending
}

function paymentProjection(input:Facts):Tables {
  const t=input.tables
  if(input.synthetic || !t.payment_records || !t.reservation_items || !t.reservation_status_events)return t
  const dates=new Map(t.reservation_status_events.filter(e=>e.status==='delivered'&&e.occurred_at)
    .map(e=>[e.reservation_id,Date.parse(String(e.occurred_at))]))
  const payments=group(t.payment_records,'reservation_id')
  const gross=new Map<unknown,number>()
  for(const line of t.reservation_items){
    gross.set(line.reservation_id,(gross.get(line.reservation_id)??0)+Number(line.unit_price_kurus??0)*Number(line.delivered_quantity??0))
  }
  const accepted=new Set<unknown>()
  for(const [id,rows] of payments){
    const delivered=dates.get(id)
    const paid=rows.filter(p=>p.status==='paid'&&p.mode==='live'&&p.proof_present===true&&
      delivered!==undefined&&Date.parse(String(p.occurred_at))<=delivered)
    const reversed=rows.some(p=>p.mode==='live'&&['refunded','reversed','chargeback'].includes(String(p.status))&&
      (!p.occurred_at||Date.parse(String(p.occurred_at))<Date.parse(input.asOf)))
    if(!reversed&&paid.length===1&&paid[0].amount_kurus===gross.get(id))accepted.add(id)
  }
  return {...t,reservation_items:t.reservation_items.map(row=>row.kind==='standard'&&!accepted.has(row.reservation_id)?
    {...row,unit_price_kurus:0}:row),payment_records:t.payment_records.filter(row=>accepted.has(row.reservation_id)&&row.status==='paid'),
    promotion_redemptions:[]}
}

type MarketingFacts={from:string;to:string;asOf:string;synthetic?:boolean;active:number|null;first:number|null;repeat:number|null;
  categories:OverviewPayload['charts'][number]['rows']|null;periodLabel?:string}
export function marketingOverview(facts:MarketingFacts):OverviewPayload {
  const period=facts.periodLabel??'Önceki tamamlanmış ay'
  const base=period+' · küçük gruplar ve tümleyicileri gizlenir.'
  const metric=(id:string,label:string,value:number|null,unit:'number'|'percent'='number')=>({id,label,value,unit,previous:null,note:base})
  const {active,first,repeat}=facts
  return {source:facts.synthetic?'synthetic':'connected',analysisAsOf:facts.asOf,coverageStart:facts.from,range:{from:facts.from,to:facts.to,partial:false},comparison:null,
    scope:'Pazarlama · '+period,category:null,
    metrics:[metric('K03','Aktif öğrenci',active),metric('K04','Yeni öğrenci',first),
      metric('K07','Tekrar satın alma oranı',active===null||repeat===null?null:100*repeat/active,'percent')],
    charts:[{id:'G02',series:['İlk gözlenen','Geri dönen'],state:active===null?'unavailable':'ready',note:base,
      rows:active===null||first===null?[]:[{label:facts.from.slice(0,7),values:[first,active-first]}]},
    {id:'G03',series:['Benzersiz rezervasyon'],state:facts.categories===null?'unavailable':facts.categories.length?'ready':'empty',
      note:base,rows:facts.categories??[]}]}
}
export type ConnectedMarketingFacts=MarketingFacts

export function connectedRead(area:Area,path:string,method:string|undefined,query:URLSearchParams,body:unknown,actor:Staff,facts:Facts):Result {
  const t:Tables={source_id_map:[],staff_profiles:[],...facts.tables}, asOf=facts.asOf
  const staff=labelStaff((t.staff_profiles??[]).filter(row=>staffRoles.includes(row.role as Staff['role']))
    .sort((a,b)=>String(a.id).localeCompare(String(b.id))).map(row=>({
      id:String(row.id),name:'',role:row.role as Staff['role'],active:row.active===true })))
  if(!staff.has(actor.id))staff.set(actor.id,labelStaff([actor]).get(actor.id)!)
  const finance=paymentProjection({...facts,tables:t})
  const tail=path.split('/').slice(1)
  const key=tail[0]??'', detail=idPattern.test(key)
  if(area==='overview'&&method==='GET'){
    const source=facts.synthetic?'synthetic':'connected'
    const result=createOverview(finance,asOf,source,facts.supportReplyEvidence)(actor,query)
    return yes(result&&{...result,source:facts.scopeNote?'presentation':source,scope:facts.scopeNote??result.scope})
  }
  if(area==='students'&&method==='GET'){
    const engine=createStudents(finance,undefined,asOf)
    if(key==='overview')return yes(engine.overview(actor,query))
    if(key==='export')return yes(engine.exportSummary(actor,query))
    return detail?yes(engine.profile(actor,key,query),404):!key?yes(engine.list(actor,query)):pending
  }
  if(area==='businesses'&&method==='GET'){
    const engine=createBusinesses(finance,undefined,asOf)
    if(detail){
      const result=engine.profile(actor,key,query)
      return yes(result&&{...result,editVersion:undefined},404)
    }
    return key==='overview'?yes(engine.overview(actor,query)):!key?yes(engine.list(actor,query)):pending
  }
  if(area==='reservations'&&method==='GET'){
    const engine=createReservations(finance,undefined,asOf)
    return key==='overview'?yes(engine.overview(actor,query)):detail?
      yes(engine.profile(actor,key,query),404):!key?yes(engine.list(actor,query)):pending
  }
  if(area==='suspended'&&method==='GET'){
    const engine=createSuspended(t,asOf)
    if(key==='overview')return yes(engine.overview(actor,query))
    if(key==='volunteers'&&actor.role!=='ADMIN')return deny
    const id=tail[1]
    if(id&&!idPattern.test(id))return yes(null,404)
    if(key==='volunteers')return yes(id?engine.detailVolunteer(actor,id,query):engine.listVolunteers(actor,query),id?404:400)
    if(key==='packages'){
      if(!id)return yes(engine.listPackages(actor,query))
      const result=engine.detailPackage(actor,id,query)
      if(!result)return yes(null,404)
      const unit=t.suspended_package_units.find(row=>row.id===id)
      if(facts.synthetic||actor.role!=='ADMIN'||!result.paidAt||
        !(unit?.state==='pending'&&result.state==='unknown'||unit?.state==='withdrawn'&&result.state==='no_show'))return yes(result)
      const now=Date.parse(asOf)
      const publicationWindows=t.pickup_windows.filter(row=>row.business_id===result.businessId&&
        Date.parse(String(row.verified_at))<=now&&Date.parse(String(row.ends_at))>now)
        .map(row=>({id:String(row.id),startsAt:String(row.starts_at),endsAt:String(row.ends_at)}))
      return yes({...result,publicationWindows})
    }
    return pending
  }
  if(area==='marketing'){
    const draftRows=new Map((t.campaigns??[]).filter(row=>row.plan&&typeof row.plan==='object'&&typeof row.status==='string'&&
      Object.hasOwn(campaignStates,row.status)).map(row=>{
      const plan=row.plan as unknown as Plan
      const record={id:String(row.id),owner:String(row.owner_staff_id),state:row.status as DraftEvent['state'],
        version:Number(row.revision),plan:{...plan,rules:{...noRules,...plan.rules}},history:[]}
      return [record.id,record]
    }))
    const records={get:(id:string)=>draftRows.get(id),values:()=>[...draftRows.values()],
      visible:(staff:Staff,draft:{owner:string})=>staff.role==='ADMIN'||draft.owner===staff.id,
      actions:(staff:Staff,draft:{state:DraftEvent['state'];plan:Plan})=>{
        if(draft.state==='draft'||draft.state==='changes')return ['edit',
          ...(Object.values(draft.plan.rules).every(value=>value==='')?['submit']:[]),...(staff.role==='ADMIN'?['archive']:[])]
        return draft.state==='pending'&&staff.role==='ADMIN'?['approve','reject','request-changes']:[]
      }}
    const engine=createMarketing({...finance,campaigns:(finance.campaigns??[]).filter(row=>!row.plan)},records,asOf,undefined,staff,facts.campaignPerformance)
    if(method==='GET'&&key==='overview'){
      // MARKETING receives a separate fixed-cohort summary via the dashboard RPC.
      const summary=engine.overview(actor,query)
      return yes(summary&&actor.role==='MARKETING'?{...summary,performanceUnavailable:facts.campaignPerformanceError,
        opportunities:[],rows:summary.rows.map(row=>({...row,audience:null}))}:summary)
    }
    if(method==='GET'&&key==='campaigns'){
      if(tail[1]){
        const result=idPattern.test(tail[1])?engine.detail(actor,tail[1],query):null
        return yes(result&&actor.role==='MARKETING'?{...result,audience:null,preview:undefined}:result,404)
      }
      const result=engine.list(actor,query)
      return yes(result&&actor.role==='MARKETING'?{...result,rows:result.rows.map(row=>({...row,audience:null}))}:result)
    }
    if(method==='POST'&&key==='audience-preview'&&actor.role==='ADMIN')return yes(engine.audience(body))
    return pending
  }
  const support=createSupport(null,t,staff,()=>Date.parse(asOf),asOf,facts.supportReplyEvidence)
  if(area==='support'&&method==='GET'){
    if(key==='overview')return yes(support.overview(actor,query))
    if(key==='tickets'&&!tail[1])return yes(support.list(actor,query))
    if(key==='tickets'&&idPattern.test(tail[1]??'')){
      const found=support.detail(actor,tail[1],query)
      return yes(tail[2]==='timeline'?found?.history:found,404)
    }
    return pending
  }
  if(area!=='analytics')return pending
  const rfm=createRfm(finance)
  const marketing=createMarketing(finance,undefined,asOf,rfm)
  const analytics=createAnalytics(finance,rfm,asOf,marketing.attributed)
  const predictions=createPredictions(finance,rfm,asOf)
  const olap=createOlap(finance,asOf,support.analysisRows)
  if(method==='GET'){
    if(path==='analytics/overview')return actor.role==='SUPPORT'?deny:yes(analytics(actor,query))
    if(path==='analytics/rfm/members')return actor.role==='ADMIN'?yes(analytics.members(actor,query)):deny
    if(path==='analytics/predictions/service')return yes(support.risk(actor))
    if(path==='analytics/recommendations'){
      const opportunities=actor.role==='ADMIN'?marketing.overview(actor,new URLSearchParams())?.opportunities??[]:[]
      const available=actor.role==='ADMIN'?createSuspended(t,asOf).overview(actor,new URLSearchParams())?.metrics.find(row=>row.key==='published')?.value??0:0
      return yes(predictions.recommendations(actor,support.risk(actor),opportunities,available))
    }
    if(path==='analytics/predictions/churn')return actor.role==='ADMIN'?yes(predictions.churn(actor)):deny
    if(path==='analytics/predictions/demand'||path==='analytics/models/performance')
      return actor.role==='ADMIN'?yes(predictions.demand(query)):deny
    if(path==='analytics/olap/metadata')return yes(olap.metadata(actor))
    if(path==='analytics/scenarios/templates')return yes({templates:scenarioAccess(actor.role).map(id=>({id,label:scenarioNames[id],inputs:scenarioInputs[id]}))})
  }
  if(method==='POST'&&['analytics/olap/query','analytics/olap/drilldown','analytics/olap/export'].includes(path)){
    const output=olap.query(actor,body)
    if(!output.result)return {status:output.status,body:{error:output.error}}
    if(!path.endsWith('/export'))return yes(output.result)
    const fields=Object.keys(output.result.total)
    const escape=(v:unknown)=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'
    return yes('\uFEFF'+[['Satır','Sütun','Katman',...fields],
      ...output.result.cells.map(row=>[row.row,row.column,row.depth,...fields.map(k=>row.values[k])])]
      .map(row=>row.map(escape).join(';')).join('\r\n'))
  }
  if((method==='GET'&&path==='analytics/scenarios/baseline')||
      (method==='POST'&&['analytics/scenarios/calculate','analytics/scenarios/compare'].includes(path))){
    const scenarios=createScenarios(olap,marketing,predictions,support.analysisRows,asOf)
    const input=method==='GET'?{scenario:query.get('scenario')??scenarioAccess(actor.role)[0],values:{},
      from:query.get('from')??undefined,to:query.get('to')??undefined}:body
    const output=scenarios.run(actor,input)
    if(!output.result)return {status:output.status,body:{error:output.error}}
    if(!path.endsWith('/compare'))return yes(output.result)
    const item=input as {scenario:Scenario}
    const values=output.result.assumptions.values
    const changes=['discount','lift','conversion','noShow','cancellation','gifts','improvement']
    const baseline=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,changes.includes(k)||k==='cost'?0:k==='rate'?15:v]))
    const cautious={...baseline,...Object.fromEntries(Object.entries(values).filter(([k])=>changes.includes(k)).map(([k,v])=>[k,Math.trunc(v/2)]))}
    const first=scenarios.run(actor,{...item,values:baseline}),second=scenarios.run(actor,{...item,values:cautious})
    return first.result&&second.result?yes({runs:[first.result,second.result,output.result]}):yes(null)
  }
  return pending
}
