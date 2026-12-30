import type { Row,Staff,Tables } from './demoStaff.ts'
import { badgeFor,badges,lifeFor,lifeLabels } from '../src/domain/students.ts'
import { channels,campaignStates,noRules,type Plan,type CampaignPoint,type CampaignOverview,type CampaignList,type CampaignDetail } from '../src/domain/marketing.ts'
import { readRules,type createCampaignChanges } from './campaignChanges.ts'
import { demoAnalysisAsOf,localDay,readOverviewRange } from './overviewDates.ts'
import { createRfm } from './rfm.ts'

const text=(v:Row[string])=>typeof v==='string'?v:''
const time=(v:Row[string])=>Date.parse(text(v))
const qty=(v:Row[string])=>typeof v==='number'?v:0
const day=86400000
const lookup=(rows:Row[])=>new Map(rows.map(row=>[row.id,row]))
function group(rows:Row[],field:string){
  const bag=new Map<Row[string],Row[]>()
  for(const row of rows){const list=bag.get(row[field]);if(list)list.push(row);else bag.set(row[field],[row])}
  return bag
}
const sum=<T>(rows:T[],f:(row:T)=>number)=>rows.reduce((total,row)=>total+f(row),0)
export const withinAttribution=(touch:number,booked:number,delivered:number)=>Number.isFinite(touch)&&touch<=booked&&booked<=delivered&&delivered-touch<=7*day
const ratio=(a:number,b:number)=>b>0?a/b:null
export type ScopedCampaignPerformance={id:string;startsAt:string;endsAt:string;reached:number|null;converted:number|null;
  clicks:number|null;exposures:number|null}

export function createMarketing(t:Tables,changes?:Pick<ReturnType<typeof createCampaignChanges>,'get'|'values'|'visible'|'actions'>,asOf=demoAnalysisAsOf,rfm=createRfm(t),staffLabels=new Map<string,Staff>(),scopedPerformance?:ScopedCampaignPerformance[]){
  const cutoff=time(asOf)
  const campaigns=lookup(t.campaigns), audiences=group(t.campaign_audiences,'campaign_id')
  const costs=group(t.campaign_costs,'campaign_id'), touches=lookup(t.campaign_events)
  const pays=group(t.reservation_items,'reservation_id'), events=group(t.reservation_status_events,'reservation_id')
  const consents=group(t.communication_consents,'student_id'), consentEvents=group(t.consent_events,'consent_id')
  const pack=lookup(t.packages), people=group(t.reservations,'student_id')
  const redemptions=group(t.promotion_redemptions,'reservation_id'), promotions=lookup(t.promotion_codes)
  const categories=[...new Set(t.packages.map(row=>text(row.category)))].sort((a,b)=>a.localeCompare(b,'tr'))
  const scopedCampaigns=new Map(scopedPerformance?.map(row=>[row.id,row]))
  function consent(student:Row[string],channel:Row[string],at:number){
    const members=(consents.get(student)??[]).filter(row=>row.channel===channel)
    return members.flatMap(row=>consentEvents.get(row.id)??[]).filter(row=>time(row.occurred_at)<=at)
      .sort((a,b)=>time(b.occurred_at)-time(a.occurred_at)||text(b.id).localeCompare(text(a.id)))[0]
  }
  const sales=new Map(t.reservations.map(row=>{
    const lines=pays.get(row.id)??[]
    const delivered=time((events.get(row.id)??[]).find(event=>event.status==='delivered')?.occurred_at)
    return [row.id,{row,lines,delivered,units:sum(lines,x=>qty(x.delivered_quantity)),
      value:row.kind==='standard'&&Number.isFinite(delivered)?sum(lines,x=>qty(x.delivered_quantity)*qty(x.unit_price_kurus)):0}]
  }))
  const before=(when:number,end:number)=>Number.isFinite(when)&&when<end
  const settled=[...sales.values()].filter(row=>row.value>0)
  const first=new Map<Row[string],number>()
  for(const row of settled)first.set(row.row.student_id,Math.min(first.get(row.row.student_id)??Infinity,row.delivered))

  function validAudience(id:Row[string],channel:Row[string],when:number){
    return (audiences.get(id)??[]).filter(row=>{
      const instant=time(row.selected_at), grant=consent(row.student_id,channel,instant)
      return instant<=when&&grant?.status==='granted'&&grant.id===row.consent_event_id
    })
  }
  const observed=t.campaign_events.filter(row=>{
    const campaign=campaigns.get(row.campaign_id), when=time(row.occurred_at)
    return campaign&&row.kind!=='raw_attribution'&&when>=time(campaign.starts_at)&&when<=time(campaign.ends_at)&&
      validAudience(campaign.id,campaign.channel,when).some(item=>item.student_id===row.student_id)&&
      consent(row.student_id,campaign.channel,when)?.status==='granted'
  })
  const links=new Map<Row[string],{campaign:Row[string];student:Row[string];touch:number;attributed:number;delivered:number;value:number;first:boolean;promotion:boolean}>()
  const candidates=[...t.campaign_attributions].sort((a,b)=>
    time(touches.get(b.touch_event_id)?.occurred_at)-time(touches.get(a.touch_event_id)?.occurred_at)||
    text(a.id).localeCompare(text(b.id)))
  for(const link of candidates){
    const touch=touches.get(link.touch_event_id), order=sales.get(link.reservation_id)
    if(!touch||!order||order.value<=0||links.has(link.reservation_id)||!touch.evidence_ref||
      !['reached','opened','clicked'].includes(text(touch.kind))||touch.student_id!==order.row.student_id)continue
    const campaign=campaigns.get(touch.campaign_id), when=time(touch.occurred_at), attributed=time(link.attributed_at)
    if(!campaign||!observed.includes(touch)||!withinAttribution(when,time(order.row.booked_at),order.delivered)||
      attributed<order.delivered||attributed>=cutoff)continue
    const grant=consent(order.row.student_id,campaign.channel,when)
    if(grant?.status!=='granted'||grant.id!==link.consent_event_id)continue
    links.set(link.reservation_id,{campaign:campaign.id,student:order.row.student_id,touch:when,attributed,delivered:order.delivered,
      value:order.value,first:first.get(order.row.student_id)===order.delivered,
      promotion:(redemptions.get(link.reservation_id)??[]).some(row=>promotions.get(row.promotion_id)?.campaign_id===campaign.id)})
  }
  type Link=NonNullable<ReturnType<typeof links.get>>
  function audience(body:unknown,dayLabel?:string,anySegment?:string[]){
    if(!body||typeof body!=='object')return null
    const request=body as Record<string,unknown>
    const channel=request.channel
    const rules=readRules(request.rules,categories)
    if(typeof channel!=='string'||!channels.includes(channel as typeof channels[number])||!rules)return null
    const union=anySegment??(rules.union?rules.union.split(','):undefined)
    const end=dayLabel?Math.min(cutoff,Date.parse(dayLabel+'T23:59:59.999+03:00')+1):cutoff
    const matched=t.students.filter(row=>time(row.created_at)<end).flatMap(row=>{
      const deliveries=(people.get(row.id)??[]).flatMap(item=>{const sale=sales.get(item.id);return sale&&before(sale.delivered,end)?[sale]:[]})
      const paid=deliveries.filter(order=>order.value>0)
      const last=paid.length?Math.max(...paid.map(row=>row.delivered)):null
      const days=last===null?null:(Date.parse(localDay(end-1))-Date.parse(localDay(last)))/day
      const badge=badgeFor(sum(deliveries,row=>row.units)).id, life=lifeFor(days)
      if(union?.length&&!union.includes(life)&&!union.includes('rfm:'+
        (rfm.score(String(row.id),Date.parse('2026-01-01T00:00:00+03:00'),end)?.segment??'')))return []
      if((rules.rfm&&rfm.score(String(row.id),Date.parse('2026-01-01T00:00:00+03:00'),end)?.segment!==rules.rfm)||
        (rules.badge&&rules.badge!==badge)||(rules.life&&rules.life!==life)||
        (rules.minDays!==''&&(days===null||days<Number(rules.minDays)))||
        (rules.maxDays!==''&&(days===null||days>Number(rules.maxDays)))||
        (rules.paid&&(rules.paid==='yes')!==Boolean(paid.length))||
        (rules.repeat&&(rules.repeat==='yes')!==(paid.length>=2))||
        (rules.frequency&&paid.length<Number(rules.frequency))||
        (rules.category&&!paid.some(order=>order.lines.some(line=>qty(line.delivered_quantity)>0&&qty(line.unit_price_kurus)>0&&pack.get(line.package_id)?.category===rules.category))))return []
      return [{badge,life,eligible:consent(row.id,channel,end-1)?.status==='granted'}]
    })
    const eligible=matched.filter(row=>row.eligible)
    return {matched:matched.length,eligible:eligible.length,excluded:matched.length-eligible.length,
      badges:badges.map(row=>({label:row.label,count:eligible.filter(member=>member.badge===row.id).length})),
      life:Object.entries(lifeLabels).map(([key,label])=>({label,count:eligible.filter(member=>member.life===key).length}))}
  }
  const eligible=(plan:Plan)=>audience(plan)?.eligible??0
  function historical(row:Row,staff:Staff,from:number,end:number){
    const when=(at:number)=>at>=from&&at<end
    const all=observed.filter(event=>event.campaign_id===row.id)
    const active=all.filter(event=>when(time(event.occurred_at)))
    const valid=validAudience(row.id,row.channel,end-1)
    const cohort=new Set(valid.map(row=>row.student_id))
    const reachEvents=group(active.filter(event=>event.kind==='reached'),'student_id')
    const reached=new Set(reachEvents.keys())
    const engagements=group(active.filter(event=>event.kind==='clicked'&&
      (reachEvents.get(event.student_id)??[]).some(reach=>time(reach.occurred_at)<=time(event.occurred_at))),'student_id')
    const engaged=new Set(engagements.keys())
    const deliveries=[...links.values()].filter(link=>link.campaign===row.id&&when(link.touch)&&link.attributed<cutoff)
    const scope=(input:Link[])=>new Set(input.map(link=>link.student))
    const reportDeliveries=[...links.values()].filter(link=>link.campaign===row.id&&when(link.delivered)&&link.attributed<cutoff)
    const converted=scope(deliveries.filter(link=>reached.has(link.student)))
    const acquired=scope(deliveries.filter(link=>link.first))
    const denom=row.channel==='e-posta'?'Gönderim':'Gösterim'
    const denominator=active.filter(event=>event.kind===(row.channel==='e-posta'?'sent':'impression'))
    const exposures=sum(denominator,event=>qty(event.count)||1)
    const clicks=sum(active.filter(event=>event.kind==='clicked'),event=>qty(event.count)||1)
    const mature=active.filter(event=>event.kind==='reached').every(event=>time(event.occurred_at)+7*day<=cutoff)
    const linked=Boolean(cohort.size)&&[...reached].every(id=>cohort.has(id))&&[...converted].every(id=>
      deliveries.some(link=>link.student===id&&(engagements.get(id)??[]).some(click=>time(click.occurred_at)<=link.delivered)))
    const financeCosts=(costs.get(row.id)??[]).filter(cost=>cost.mode==='synthetic'&&cost.evidence_ref&&cost.cost_kind==='advertising'&&when(time(cost.occurred_at)))
    const full=from<=time(row.starts_at)&&end>time(row.ends_at)
    const cost=financeCosts.length?sum(financeCosts,row=>qty(row.amount_kurus)):null
    const value=all.length?sum(deliveries,row=>row.value):null
    const point:CampaignPoint={id:text(row.id),name:text(row.name),channel:text(row.channel),
      status:row.status==='historical'?'historical':'synthetic_complete',from:localDay(time(row.starts_at)),to:localDay(time(row.ends_at)-1),
      audience:cohort.size||null,reach:all.length?reached.size:null,engagement:all.length?engaged.size:null,
      converted:all.length?converted.size:null,deliveries:all.length?reportDeliveries.length:null,
      acquired:all.length?acquired.size:null,rate:all.length&&mature?ratio(converted.size,reached.size):null,
      ctr:ratio(clicks,exposures),clicks:all.length?clicks:null,exposures:denominator.length?exposures:null,denominator:denom,
      raw:t.campaign_events.filter(event=>event.campaign_id===row.id&&event.kind==='raw_attribution'&&when(time(event.occurred_at))).length,
      promotionRedemptions:reportDeliveries.filter(link=>link.promotion).length,
      stages:all.length&&mature&&linked?[{label:'İzinli hedef kitle',count:cohort.size},{label:'Erişilen öğrenci',count:reached.size},
        {label:'Etkileşim kuran öğrenci',count:engaged.size},{label:'Ücretli alışveriş yapan öğrenci',count:converted.size}]:[],linked:mature&&linked}
    if(staff.role==='ADMIN')point.finance={cost,value,budget:typeof row.budget_kurus==='number'?row.budget_kurus:null,
      roas:full&&mature&&cost&&value!==null?ratio(value,cost):null,cpa:full&&mature&&cost!==null?ratio(cost,acquired.size):null}
    const scoped=scopedCampaigns.get(point.id)
    if(staff.role==='MARKETING'&&scoped&&from<=time(scoped.startsAt)&&end>time(scoped.endsAt)){
      point.reach=scoped.reached
      point.converted=scoped.converted
      point.rate=scoped.converted!==null&&scoped.reached!==null?ratio(scoped.converted,scoped.reached):null
      point.clicks=scoped.clicks
      point.exposures=scoped.exposures
      point.ctr=scoped.clicks!==null&&scoped.exposures!==null?ratio(scoped.clicks,scoped.exposures):null
    }
    return {point,cohort,reached,converted,acquired}
  }
  function draftPoint(staff:Staff,draft:NonNullable<ReturnType<NonNullable<typeof changes>['get']>>):CampaignPoint{
    return {id:draft.id,name:draft.plan.name,channel:draft.plan.channel,status:draft.state,from:draft.plan.from,to:draft.plan.to,
      goal:draft.plan.goal,owner:staffLabels.get(draft.owner)?.name,audience:eligible(draft.plan),
      reach:null,engagement:null,converted:null,deliveries:null,acquired:null,rate:null,ctr:null,raw:0,stages:[],linked:false,
      clicks:null,exposures:null,denominator:draft.plan.channel==='e-posta'?'Gönderim':'Gösterim',
      ...(staff.role==='ADMIN'?{finance:{cost:null,value:null,roas:null,cpa:null,budget:Math.round(Number(draft.plan.budget)*100)}}:{})}
  }
  function select(staff:Staff,p:URLSearchParams){
    const range=readOverviewRange(p,asOf)?.range
    const channel=p.get('channel')
    if(!range|| (channel&&!channels.includes(channel as typeof channels[number])))return null
    const deliverers=new Set([...links.values()].filter(link=>link.delivered>=range.start&&link.delivered<range.end).map(link=>link.campaign))
    const subset=t.campaigns.filter(row=>(!channel||row.channel===channel)&&
      ((time(row.starts_at)<range.end&&time(row.ends_at)>=range.start)||deliverers.has(row.id)))
      .map(row=>historical(row,staff,range.start,range.end))
    const drafts=(changes?.values()??[]).filter(row=>changes?.visible(staff,row)&&(!channel||row.plan.channel===channel)&&
      ((p.get('preset')??'all')==='all'||row.plan.from<=range.to&&row.plan.to>=range.from)).map(row=>draftPoint(staff,row))
    return {range,subset,rows:[...subset.map(row=>row.point),...drafts]}
  }
  function overview(staff:Staff,p:URLSearchParams):CampaignOverview|null{
    const q=select(staff,p)
    if(!q)return null
    const union=(key:'cohort'|'reached'|'converted'|'acquired')=>new Set(q.subset.flatMap(row=>[...row[key]])).size
    const hasEvidence=q.subset.some(row=>row.point.reach!==null)
    const audienceCount=hasEvidence?union('cohort'):null, deliveries=hasEvidence?sum(q.subset,row=>row.point.deliveries??0):null
    const planned=q.rows.filter(row=>row.status==='approved'||row.status==='scheduled').length
    const measured=(key:'rate'|'ctr')=>q.rows.filter(row=>row[key]!==null)
    const scopedMetrics:CampaignOverview['metrics']=[
      {label:'Atanmış kampanya',value:q.rows.length},
      {label:'Dönüşümü ölçülebilen kampanya',value:measured('rate').length||null},
      {label:'Tıklaması ölçülebilen kampanya',value:measured('ctr').length||null},
      {label:'En yüksek kampanya dönüşümü',value:measured('rate').length?Math.max(...measured('rate').map(row=>row.rate!)):null,unit:'percent'},
    ]
    const metrics:CampaignOverview['metrics']=staff.role==='MARKETING'&&scopedPerformance?scopedMetrics:
      [{label:'Kampanya',value:q.rows.length},{label:'İzinli hedef kitle',value:audienceCount},
      {label:'Benzersiz erişim',value:hasEvidence?union('reached'):null},{label:'Ücretli paket teslimi',value:deliveries},
      {label:'İlk alışverişini yapan öğrenci',value:hasEvidence?union('acquired'):null},{label:'Kampanya dönüşüm oranı',
        value:hasEvidence?ratio(union('converted'),union('reached')):null,unit:'percent'}]
    const channel=p.get('channel')??'uygulama'
    const labels={never:'İlk sipariş',risk:'Yeniden etkileşim',passive:'Yeniden kazanım',recent:'Sadakat'}
    const channelPerformance=channels.map(channel=>{
      const rows=q.subset.filter(row=>row.point.channel===channel)
      const observed=rows.filter(row=>row.point.reach!==null)
      const mature=observed.filter(row=>row.cohort.size>0&&row.point.rate!==null)
      const eventRows=observed.filter(row=>row.point.exposures!==null)
      if(scopedPerformance&&staff.role==='MARKETING'){
        const published=rows.filter(row=>row.point.exposures!==null&&row.point.clicks!==null)
        return {channel,measuredCampaigns:published.length,
          exposures:published.length?sum(published,row=>row.point.exposures??0):null,
          clicks:published.length?sum(published,row=>row.point.clicks??0):null,reached:null,converted:null}
      }
      return {channel,exposures:eventRows.length?sum(eventRows,row=>row.point.exposures??0):null,
        clicks:eventRows.length?sum(eventRows,row=>row.point.clicks??0):null,
        reached:mature.length?new Set(mature.flatMap(row=>[...row.reached])).size:null,
        converted:mature.length?new Set(mature.flatMap(row=>[...row.converted])).size:null}
    })
    return {from:q.range.from,to:q.range.to,partial:q.range.partial,planEarliest:localDay(cutoff),rows:q.rows,metrics,categories,channelPerformance,
      promotions:t.promotion_codes.map(row=>({id:text(row.id),code:text(row.code),from:localDay(time(row.starts_at)),to:localDay(time(row.ends_at)-1)})),
      opportunities:Object.entries(labels).map(([life,label])=>({label,life,eligible:audience({channel,rules:{...noRules,life}},q.range.to)?.eligible??0})),
      summary:{audience:audienceCount,deliveries,planned,converted:hasEvidence?union('converted'):null,reached:hasEvidence?union('reached'):null}}
  }
  function list(staff:Staff,p:URLSearchParams):CampaignList|null{
    const q=select(staff,p),page=Number(p.get('page')??'1'),sort=p.get('sort')??'date'
    const query=(p.get('q')??'').trim().toLocaleLowerCase('tr')
    const goal=p.get('goal'),owner=p.get('owner'),status=p.get('status')
    if(!q||!Number.isSafeInteger(page)||page<1||query.length>100||!['date','reach','deliveries'].includes(sort)||
      (status&&!Object.hasOwn(campaignStates,status)))return null
    const rows=q.rows.filter(row=>(!query||row.name.toLocaleLowerCase('tr').includes(query))&&(!goal||row.goal===goal)&&
      (!owner||row.owner?.toLocaleLowerCase('tr').includes(owner.toLocaleLowerCase('tr')))&&(!status||row.status===status))
      .sort((a,b)=>(sort==='reach'?(b.reach??-1)-(a.reach??-1):sort==='deliveries'?(b.deliveries??-1)-(a.deliveries??-1):b.from.localeCompare(a.from))||
        a.name.localeCompare(b.name,'tr'))
    const size=6,actual=Math.min(page,Math.max(1,Math.ceil(rows.length/size)))
    return {rows:rows.slice((actual-1)*size,actual*size),total:rows.length,page:actual,size}
  }
  function detail(staff:Staff,id:string,p:URLSearchParams):CampaignDetail|null{
    const draft=changes?.get(id)
    if(draft&&changes?.visible(staff,draft))return {...draftPoint(staff,draft),plan:draft.plan,version:draft.version,actions:changes.actions(staff,draft),
      history:draft.history,preview:audience(draft.plan)??undefined}
    const row=campaigns.get(id),range=readOverviewRange(p,asOf)?.range
    return row&&range?historical(row,staff,range.start,range.end).point:null
  }
  return {overview,list,detail,audience,eligible,attributed:(id:string,end:number)=>(links.get(id)?.attributed??Infinity)<end}
}
