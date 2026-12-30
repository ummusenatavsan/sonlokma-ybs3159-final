import { buckets,demoAnalysisAsOf,localDay,readOverviewRange,type Window } from './overviewDates.ts'
import { badgeFor } from '../src/domain/students.ts'
import { packageStates,volunteerSegments,type BusinessPoint,type Contribution,type PackageRow,type Segment,type SuspendedOverview,type UnitState,type Volunteer } from '../src/domain/suspended.ts'
import type { Row,Staff,Tables } from './demoStaff.ts'

const str=(value:unknown)=>typeof value==='string'?value:''
const at=(value:unknown)=>Date.parse(str(value))
const sum=<T>(values:T[],read:(row:T)=>number)=>values.reduce((total,row)=>total+read(row),0)
const keyBy=(rows:Row[])=>new Map(rows.map(row=>[row.id,row]))
function by(rows:Row[],key:string){
  const groups=new Map<Row[string],Row[]>()
  for(const row of rows){const list=groups.get(row[key]);if(list)list.push(row);else groups.set(row[key],[row])}
  return groups
}
const inside=(date:number,range:Window)=>date>=range.start&&date<range.end
const ratio=(part:number,total:number)=>total?part/total:null
const elapsed=(date:number,end:number)=>(Date.parse(localDay(end-1))-Date.parse(localDay(date)))/86400000
const newest=(rows:Row[],field:string,end:number)=>rows.filter(row=>at(row[field])<end).sort((a,b)=>at(b[field])-at(a[field]))[0]

export function volunteerSegment(days:number|null,frequency:number):Segment{
  if(days===null)return 'never'
  if(days>=90)return 'passive'
  if(days>=75)return 'risk'
  if(frequency>=3)return 'regular'
  return frequency===2?'repeat':'first'
}
export function createSuspended(t:Tables,asOf=demoAnalysisAsOf){
  const people=keyBy(t.volunteers), contribution=keyBy(t.suspended_contributions), packages=keyBy(t.packages),businesses=keyBy(t.businesses)
  const items=keyBy(t.reservation_items),reservations=keyBy(t.reservations), units=by(t.suspended_package_units,'contribution_id')
  const unitEvents=by(t.suspended_package_events,'unit_id'), allocations=by(t.suspended_package_allocations,'unit_id')
  const verification=by(t.volunteer_verification_events,'volunteer_id'), tickets=keyBy(t.support_tickets)
  const bookingEvents=by(t.reservation_status_events,'reservation_id')
  const eligiblePayments=t.contribution_payment_records.filter(row=>['paid','simulated_paid'].includes(str(row.status))&&
    typeof row.amount_kurus==='number'&&row.amount_kurus>0&&Number.isFinite(at(row.occurred_at))&&contribution.has(row.contribution_id))
    .sort((a,b)=>at(a.occurred_at)-at(b.occurred_at))
  const payments=new Map<Row[string],Row>()
  for(const row of eligiblePayments)if(!payments.has(row.contribution_id))payments.set(row.contribution_id,row)
  const paidFor=new Map<Row[string],Row[]>()
  for(const [id,payment] of payments){
    const volunteer=contribution.get(id)?.volunteer_id
    paidFor.set(volunteer,[...(paidFor.get(volunteer)??[]),payment])
  }
  const bookingFor=(allocation:Row)=>reservations.get(items.get(allocation.reservation_item_id)?.reservation_id)
  const deliveredByStudent=new Map<Row[string],{date:number;units:number}[]>()
  for(const row of t.reservation_items){
    const booking=reservations.get(row.reservation_id)
    const event=booking&&(bookingEvents.get(booking.id)??[]).find(item=>item.status==='delivered')
    if(!booking||!event||!Number.isFinite(at(event.occurred_at))||!(Number(row.delivered_quantity)>0))continue
    const history=deliveredByStudent.get(booking.student_id)??[]
    history.push({date:at(event.occurred_at),units:Number(row.delivered_quantity)})
    deliveredByStudent.set(booking.student_id,history)
  }
  function scoped(actor:Staff){
    if(actor.role!=='SUPPORT')return null
    return new Set(t.support_assignments.filter(row=>row.staff_id===actor.id&&!row.ended_at&&!row.unassigned_at)
      .map(row=>tickets.get(row.ticket_id)?.reservation_id).filter(Boolean))
  }
  function project(unit:Row,end:number,allowed:Set<Row[string]>|null){
    const gift=contribution.get(unit.contribution_id)!,paid=payments.get(gift.id)
    const pkg=packages.get(unit.package_id),business=businesses.get(pkg?.business_id)
    const offers=(allocations.get(unit.id)??[]).filter(row=>at(row.allocated_at)<end&&(!allowed||allowed.has(bookingFor(row)?.id)))
    if(allowed&&!offers.length)return null
    const delivered=offers.find(row=>row.outcome==='delivered'&&at(row.ended_at)<end)
    const events=(unitEvents.get(unit.id)??[]).filter(event=>at(event.occurred_at)<end&&
      (!allowed||offers.some(offer=>offer.id===event.allocation_id))).sort((a,b)=>at(a.occurred_at)-at(b.occurred_at))
    const paidAt=paid&&at(paid.occurred_at)<end?str(paid.occurred_at):null
    const entry=events.at(-1)?.event_kind
    const latestOffer=[...offers].sort((a,b)=>at(b.allocated_at)-at(a.allocated_at))[0]
    const terminal=latestOffer&&at(latestOffer.ended_at)<end?latestOffer.outcome:undefined
    const state:UnitState=!paidAt?'pending':delivered?'delivered':entry==='published'||entry==='republished'?'published':
      terminal==='no_show'||entry==='no_show'?'no_show':terminal==='canceled'||entry==='canceled'?'canceled':
        entry==='expired'?'expired':latestOffer||entry==='reserved'||entry==='allocated'?'allocated':'unknown'
    const view:PackageRow={id:str(unit.id),name:str(pkg?.name)||'Askıda paket',business:str(business?.name),businessId:str(business?.id),
      state,paidAt:allowed?null:paidAt,deliveredAt:delivered?str(delivered.ended_at):null}
    return {view,offers,delivered,events,paidAt,volunteer:gift.volunteer_id,created:at(gift.created_at),id:gift.id}
  }
  function volunteer(row:Row,range:Window):Volunteer{
    const history=(paidFor.get(row.id)??[]).filter(payment=>at(payment.occurred_at)<range.end)
    const recent=history.filter(payment=>inside(at(payment.occurred_at),range))
    const first=history[0],last=history.at(-1)
    const days=last?elapsed(at(last.occurred_at),range.end):null
    const detail:Contribution[]=recent.map(payment=>{
      const gift=contribution.get(payment.contribution_id)!,pkg=packages.get(gift.package_id)
      const related=(units.get(gift.id)??[]).flatMap(unit=>project(unit,range.end,null)??[])
      return {id:str(gift.id),date:str(payment.occurred_at),package:str(pkg?.name),business:str(businesses.get(pkg?.business_id)?.name),
        amount:Number(payment.amount_kurus),units:related.length,delivered:related.filter(unit=>unit.view.state==='delivered').length,
        states:[...new Set(related.map(unit=>unit.view.state))]}
    })
    return {id:str(row.id),name:str(row.display_name),email:str(row.email),created:str(row.created_at),
      verified:str(newest(verification.get(row.id)??[],'occurred_at',range.end)?.status)||'unknown',
      segment:volunteerSegment(days,history.length),days,first:first?str(first.occurred_at):null,last:last?str(last.occurred_at):null,
      frequency:recent.length,amount:sum(detail,row=>row.amount),units:sum(detail,row=>row.units),delivered:sum(detail,row=>row.delivered),history:detail}
  }
  const band=(days:number|null)=>days===null?'never':days>=90?'90+':days>=75?'75–89':'0–74'
  function select(actor:Staff,p:URLSearchParams){
    const range=readOverviewRange(p,asOf)?.range
    if(!range)return null
    const allowed=scoped(actor)
    const all=t.suspended_package_units.flatMap(unit=>project(unit,range.end,allowed)??[]).filter(unit=>unit.created<range.end)
    const paid=[...payments.values()].filter(row=>inside(at(row.occurred_at),range))
    const donors=actor.role==='SUPPORT'?[]:t.volunteers.filter(row=>at(row.created_at)<range.end).map(row=>volunteer(row,range))
    const funded=all.filter(unit=>inside(at(unit.paidAt),range))
    const delivered=all.filter(unit=>inside(at(unit.view.deliveredAt),range))
    const visible=all.filter(unit=>unit.created>=range.start||inside(at(unit.paidAt),range)||inside(at(unit.view.deliveredAt),range)||unit.view.state==='published'||
      unit.offers.some(row=>inside(at(row.allocated_at),range)))
    return {range,all,visible,paid,donors,funded,delivered,allowed}
  }
  function overview(actor:Staff,p:URLSearchParams):SuspendedOverview|null{
    const data=select(actor,p),scale=p.get('scale')??'month'
    if(!data||(scale!=='day'&&scale!=='week'&&scale!=='month'))return null
    const {range,all,visible,paid,donors,funded,delivered,allowed}=data
    const limited=allowed!==null,active=donors.filter(row=>row.frequency>0)
    const money=limited?null:sum(paid,row=>Number(row.amount_kurus))
    const available=all.filter(row=>row.view.state==='published').length
    const selectedOffers=all.flatMap(row=>row.offers.filter(offer=>inside(at(offer.allocated_at),range)&&at(offer.ended_at)<range.end&&
      ['delivered','canceled','no_show'].includes(str(offer.outcome))))
    const success=ratio(selectedOffers.filter(offer=>offer.outcome==='delivered').length,selectedOffers.length)
    const students=new Map<Row[string],string|null>()
    for(const unit of [...delivered].sort((a,b)=>at(a.view.deliveredAt)-at(b.view.deliveredAt))){
      const person=unit.delivered&&bookingFor(unit.delivered)?.student_id
      if(!person||students.has(person))continue
      const count=unit.delivered?.eligibility_delivered_count
      const logs=deliveredByStudent.get(person)
      const before=at(unit.delivered?.allocated_at)
      const badge=typeof count==='number'?badgeFor(count).label:
        Number.isFinite(before)&&logs&&!unit.delivered?.legacy_unverified?badgeFor(sum(logs.filter(event=>event.date<before),event=>event.units)).label:null
      students.set(person,badge)
    }
    const badges=[...new Set([...students.values()].filter((name):name is string=>name!==null))].map(label=>
      ({label,count:[...students.values()].filter(value=>value===label).length}))
    const businessRows:BusinessPoint[]=[...businesses.values()].flatMap(row=>{
      const own=visible.filter(unit=>unit.view.businessId===row.id)
      if(!own.length)return []
      const outcomes=selectedOffers.filter(offer=>bookingFor(offer)?.business_id===row.id)
      return [{id:str(row.id),name:str(row.name),funded:limited?0:funded.filter(unit=>unit.view.businessId===row.id).length,
        published:own.filter(unit=>unit.view.state==='published').length,allocated:own.filter(unit=>unit.view.state==='allocated').length,
        delivered:delivered.filter(unit=>unit.view.businessId===row.id).length,canceled:own.filter(unit=>unit.view.state==='canceled').length,
        expired:own.filter(unit=>unit.view.state==='expired').length,rate:ratio(outcomes.filter(offer=>offer.outcome==='delivered').length,outcomes.length)}]
    })
    return {from:range.from,to:range.to,privateDirectory:actor.role==='ADMIN',limited,
      metrics:[{key:'volunteers',label:'Toplam gönüllü',value:limited?null:donors.length},
        {key:'active',label:'Dönemde katkı yapan gönüllü',value:limited?null:active.length},{key:'funded',label:'Toplam askıya bırakılan paket',value:limited?null:funded.length},
        {key:'published',label:'Kullanılabilir askıda paket',value:available},{key:'delivered',label:'Teslim edilen askıda paket',value:delivered.length},
        {key:'amount',label:'Toplam gönüllü katkısı',value:money,money:true}],
      states:Object.keys(packageStates).map(key=>({key:key as UnitState,count:visible.filter(unit=>unit.view.state===key).length})),
      segments:Object.keys(volunteerSegments).map(key=>({key:key as Segment,count:donors.filter(row=>row.segment===key).length})),
      matrix:['0–74','75–89','90+'].flatMap(label=>[1,2,3].map(frequency=>{
        const matching=donors.filter(row=>band(row.days)===label&&Math.min(3,row.frequency)===frequency)
        return {band:label,frequency,count:matching.length,amount:limited?null:sum(matching,row=>row.amount)}
      })),
      trend:limited?[]:buckets(range,scale).map(bin=>{
        const rows=paid.filter(row=>inside(at(row.occurred_at),bin))
        const members=new Set(rows.map(row=>contribution.get(row.contribution_id)?.volunteer_id))
        const first=[...members].filter(id=>inside(at(paidFor.get(id)?.[0]?.occurred_at),bin)).length
        return {from:bin.from,to:bin.to,amount:sum(rows,row=>Number(row.amount_kurus)),
          units:sum(rows,row=>(units.get(row.contribution_id)??[]).length),people:members.size,first,repeat:members.size-first}
      }),
      businesses:businessRows,impact:{students:students.size,delivered:delivered.length,amount:money,
        repeat:ratio(active.filter(row=>row.frequency>=2).length,active.length),success,badges,
        unknownBadges:[...students.values()].filter(value=>value===null).length}}
  }
  function paginate<T>(rows:T[],p:URLSearchParams){
    const page=Number(p.get('page')??1),size=9
    if(!Number.isSafeInteger(page)||page<1)return null
    const current=Math.min(page,Math.max(1,Math.ceil(rows.length/size)))
    return {rows:rows.slice((current-1)*size,current*size),page:current,size,total:rows.length}
  }
  function listVolunteers(actor:Staff,p:URLSearchParams){
    if(actor.role!=='ADMIN')return null
    const data=select(actor,p)
    if(!data)return null
    const segment=p.get('segment'),frequency=p.get('frequency'),sort=p.get('sort')??'recent'
    const low=p.get('min'),high=p.get('max'),units=p.get('units'),last=p.get('last')
    const query=(p.get('q')??'').trim().toLocaleLowerCase('tr')
    if(query.length>100||(segment&&segment!=='active'&&!Object.hasOwn(volunteerSegments,segment))||
      (frequency&&!['1','2','3'].includes(frequency))||!['recent','amount','units','name'].includes(sort)||
      [low,high,units].some(value=>value!==null&&(!/^\d{1,9}$/.test(value)))||(low!==null&&high!==null&&Number(low)>Number(high))||
      (last&&!/^20\d{2}-\d{2}-\d{2}$/.test(last)))return null
    const rows=data.donors.filter(row=>(!segment||(segment==='active'?row.frequency>0:row.segment===segment))&&
      (!frequency||Math.min(3,row.frequency)===Number(frequency))&&(!p.get('band')||band(row.days)===p.get('band'))&&
      (!query||row.name.toLocaleLowerCase('tr').includes(query)||row.email.toLocaleLowerCase('tr').includes(query))&&
      (low===null||row.amount>=Number(low)*100)&&(high===null||row.amount<=Number(high)*100)&&(units===null||row.units>=Number(units))&&
      (!last||Boolean(row.last&&localDay(at(row.last))>=last)))
      .sort((a,b)=>(sort==='amount'?b.amount-a.amount:sort==='units'?b.units-a.units:sort==='recent'?(b.last??'').localeCompare(a.last??''):0)||
        a.name.localeCompare(b.name,'tr')).map(row=>({...row,history:[]}))
    return paginate(rows,p)
  }
  function detailVolunteer(actor:Staff,id:string,p:URLSearchParams){
    const range=readOverviewRange(p,asOf)?.range,row=people.get(id)
    return actor.role==='ADMIN'&&row&&range&&at(row.created_at)<range.end?volunteer(row,range):null
  }
  function listPackages(actor:Staff,p:URLSearchParams){
    if(actor.role==='MARKETING')return null
    const data=select(actor,p),state=p.get('state'),business=p.get('business'),scope=p.get('scope')
    if(!data||(state&&!Object.hasOwn(packageStates,state))||(business&&!businesses.has(business))||
      (scope&&!['funded','delivered'].includes(scope)))return null
    const pool=scope==='funded'?data.funded:scope==='delivered'?data.delivered:data.visible
    return paginate(pool.filter(unit=>(!state||unit.view.state===state)&&(!business||unit.view.businessId===business)).map(row=>row.view),p)
  }
  function detailPackage(actor:Staff,id:string,p:URLSearchParams){
    if(actor.role==='MARKETING')return null
    const data=select(actor,p),row=data?.all.find(unit=>unit.view.id===id)
    return row?{...row.view,events:row.events.map(event=>({kind:str(event.event_kind),date:str(event.occurred_at)}))}:null
  }
  return {overview,listVolunteers,detailVolunteer,listPackages,detailPackage}
}
