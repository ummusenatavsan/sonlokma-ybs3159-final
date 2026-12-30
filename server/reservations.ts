import { buckets, demoAnalysisAsOf, readOverviewRange, type Window } from './overviewDates.ts'
import type { Row, Staff, Tables } from './demoStaff.ts'
import type { createReservationChanges } from './reservationChanges.ts'
import { reservationStates, type Counts, type ReservationKind, type ReservationDetail, type ReservationList, type ReservationRow, type ReservationState, type ReservationSummary } from '../src/domain/reservations.ts'

const str=(value:Row[string])=>typeof value==='string'?value:''
const n=(value:Row[string])=>typeof value==='number'?value:0
const ms=(value:Row[string])=>Date.parse(str(value))

const inRange=(time:number,range:Window)=>time>=range.start&&time<range.end
const counts=():Counts=>({delivered:0,canceled:0,no_show:0,reserved:0,unknown:0})
const collator=new Intl.Collator('tr',{sensitivity:'base'})
const fold=(value:string)=>value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
const key=(rows:Row[])=>new Map(rows.map(row=>[row.id,row]))
function group(rows:Row[],field:string){
  const out=new Map<Row[string],Row[]>()
  for(const row of rows){const list=out.get(row[field]);if(list)list.push(row);else out.set(row[field],[row])}
  return out
}
export function istanbulSlot(time:number){
  const local=new Date(time+10_800_000)
  return {day:(local.getUTCDay()+6)%7,hour:local.getUTCHours()}
}
export function createReservations(t:Tables,changes?:ReturnType<typeof createReservationChanges>,asOf=demoAnalysisAsOf){
  const fullEnd=ms(asOf)
  const events=group(t.reservation_status_events,'reservation_id'), lines=group(t.reservation_items,'reservation_id')
  const students=key(t.students), businesses=key(t.businesses), packs=key(t.packages), windows=key(t.pickup_windows)
  const contents=group(t.package_contents,'package_id')
  const map=new Map(t.source_id_map.filter(row=>row.target_entity==='reservations').map(row=>[row.target_id,str(row.source_id)]))
  const assignments=group(t.support_assignments,'staff_id'), cases=group(t.support_tickets,'reservation_id')
  const payment=group(t.payment_records,'reservation_id'), redemptions=group(t.promotion_redemptions,'reservation_id')
  const attributions=group(t.campaign_attributions,'reservation_id'), campaignEvents=key(t.campaign_events), campaigns=key(t.campaigns)
  const allocations=group(t.suspended_package_allocations,'reservation_item_id'), units=key(t.suspended_package_units)
  const donations=group(t.contribution_payment_records,'contribution_id'), donationEvents=group(t.suspended_package_events,'allocation_id')
  const reviews=group(t.complaint_reviews,'ticket_id'), coupons=group(t.compensation_coupons,'complaint_review_id')
  const categories=[...new Set(t.packages.map(row=>str(row.category)))].sort(collator.compare)
  const source=t.reservations.map(row=>{
    const items=lines.get(row.id)??[]
    const history=[...(events.get(row.id)??[])].sort((a,b)=>(ms(a.occurred_at)||Infinity)-(ms(b.occurred_at)||Infinity))
    return {row,items,history,id:str(row.id),date:str(row.booked_at),type:str(row.kind) as ReservationKind,
      code:map.get(row.id)??str(row.id).slice(0,8).toUpperCase(),
      packs:items.map(line=>packs.get(line.package_id)).filter((pack):pack is Row=>Boolean(pack))}
  })
  type Source=typeof source[number]
  function materialize(entry:Source,range:Window){
    const change=range.end===fullEnd?changes?.get(entry.id):undefined
    const history=entry.history.filter(event=>!event.occurred_at ? range.end===fullEnd : ms(event.occurred_at)<range.end)
    const old=history.at(-1)
    const unknown=entry.history.some(event=>event.status==='no_show'&&!event.occurred_at)
    const status=(change?.status??(range.end===fullEnd?entry.row.current_status:unknown?'unknown':old?.status??'unknown')) as ReservationState
    const delivered=change?.status==='delivered'?fullEnd-1:ms(history.find(event=>event.status==='delivered')?.occurred_at)
    const verified=windows.get(entry.row.pickup_window_id)
    const window=verified && verified.business_id===entry.row.business_id &&
      ms(verified.verified_at)<range.end && ms(verified.ends_at)>ms(verified.starts_at) &&
      (!Number.isFinite(delivered)||ms(verified.verified_at)<=delivered)?verified:null
    const quantity=(line:Row)=>change?.status==='delivered'?n(line.ordered_quantity):n(line.delivered_quantity)
    const physical=status==='delivered'?entry.items.reduce((total,line)=>total+quantity(line),0):0
    return {...entry,status,history,change,delivered,window,quantity,physical,
      gross:entry.type==='standard'&&status==='delivered'?entry.items.reduce((sum,line)=>sum+quantity(line)*n(line.unit_price_kurus),0):0}
  }
  function scope(staff:Staff,range:Window){
    return staff.role==='SUPPORT'?new Set((assignments.get(staff.id)??[]).filter(row=>row.demo ? range.end===fullEnd&&!row.ended_at :
      ms(row.assigned_at)<range.end&&!row.unassigned_at&&!t.support_assignments.some(next=>next.demo&&next.ticket_id===row.ticket_id) &&
      (!row.ended_at||ms(row.ended_at)>fullEnd)).map(row=>row.ticket_id)):null
  }
  function allowedCases(id:string,allowed:Set<Row[string]>|null,range:Window){
    return (cases.get(id)??[]).filter(row=>ms(row.opened_at)<range.end&&(!allowed||allowed.has(row.id)))
  }
  function filtered(staff:Staff,p:URLSearchParams){
    const range=readOverviewRange(p,asOf)?.range
    const type=p.get('type'),status=p.get('status'),biz=p.get('business'),category=p.get('category'),slot=p.get('slot'), mode=p.get('mode')??'booked'
    if(!range || (type!==null&&type!=='standard'&&type!=='suspended') ||
      (status!==null&&!Object.hasOwn(reservationStates,status)) || (biz!==null&&!businesses.has(biz)) ||
      (category!==null&&!categories.includes(category)) || !['booked','delivered'].includes(mode) ||
      (slot!==null&&!/^[0-6]:(?:[0-9]|1[0-9]|2[0-3])$/.test(slot))) return null
    const allowed=scope(staff,range)
    const permitted=source.filter(entry=>ms(entry.date)<range.end&&(!allowed||allowedCases(entry.id,allowed,range).length))
    const all=permitted.filter(entry=>(!type||entry.type===type)&&(!biz||entry.row.business_id===biz)&&
      (!category||entry.packs.some(pack=>pack.category===category))).map(entry=>materialize(entry,range))
      .filter(entry=>(!status||status===entry.status))
    const stamp=(entry:typeof all[number])=>mode==='delivered'?entry.delivered:ms(entry.date)
    const basis=all.filter(entry=>inRange(stamp(entry),range))
    const matched=(time:number)=>{if(!slot)return true;if(!Number.isFinite(time))return false;const s=istanbulSlot(time);return slot===s.day+':'+s.hour}
    return {range,allowed,permitted,basis,rows:basis.filter(entry=>matched(stamp(entry))),
      deliveries:all.filter(entry=>inRange(entry.delivered,range)&&matched(stamp(entry)))}
  }
  function tally(rows:{status:ReservationState}[]){
    const result=counts()
    for(const row of rows) result[row.status]++
    return result
  }
  function distribution(values:string[]){
    const result=new Map<string,number>()
    for(const value of values)result.set(value,(result.get(value)??0)+1)
    return [...result].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||collator.compare(a.label,b.label))
  }
  const actors:Record<string,string>={student:'Öğrenci',business:'İşletme',staff:'Personel',system:'Sistem'}
  const reasons:Record<string,string>={'Öğrenci plan değişikliği':'Öğrenci plan değişikliği',student_request:'Öğrenci talebi',business_unavailable:'İşletme müsait değil',operational:'Operasyon',unavailable:'Müsaitlik'}
  function overview(staff:Staff,p:URLSearchParams):ReservationSummary|null{
    const q=filtered(staff,p)
    if(!q)return null
    const {range,basis,rows,deliveries}=q
    const total=tally(rows), completed=total.delivered+total.canceled+total.no_show
    const heat=Array.from({length:7},()=>Array<number>(24).fill(0))
    for(const row of basis){const s=istanbulSlot(p.get('mode')==='delivered'?row.delivered:ms(row.date));heat[s.day][s.hour]++}
    const span=(range.end-range.start)/86400000
    const time=p.get('mode')==='delivered'?(row:typeof rows[number])=>row.delivered:(row:typeof rows[number])=>ms(row.date)
    const trend=buckets(range,span<=21?'day':span<=90?'week':'month').map(bin=>{
      const bucket=rows.filter(row=>inRange(time(row),bin))
      return {from:bin.from,to:bin.to,standard:bucket.filter(row=>row.type==='standard').length,suspended:bucket.filter(row=>row.type==='suspended').length}
    })
    const canceled=rows.filter(row=>row.status==='canceled').map(row=>{
      const event=row.history.find(event=>event.status==='canceled')
      return {reason:row.change?.status==='canceled'?'Demo gerekçesi kaydedildi':reasons[str(event?.reason)]??(event?.reason?'Diğer kayıtlı neden':'Bilinmiyor'),
        actor:row.change?.status==='canceled'?'Personel':actors[str(event?.actor_kind)]??'Bilinmiyor'}
    })
    const measured=deliveries.filter(row=>row.window)
    const within=measured.filter(row=>row.delivered>=ms(row.window?.starts_at)&&row.delivered<=ms(row.window?.ends_at)).length
    const ids=new Set(q.permitted.map(row=>row.row.business_id))
    return {from:range.from,to:range.to,partial:range.partial,scope:staff.role==='SUPPORT'?'Yetkili vakalara bağlı rezervasyonlar':
      staff.role==='MARKETING'?'Toplu rezervasyon davranışı':'Rezervasyon ve teslim operasyonu',
      total:rows.length,physical:deliveries.reduce((sum,row)=>sum+row.physical,0),success:completed?total.delivered/completed*100:null,
      ...(staff.role==='MARKETING'?{}:{timely:{delivered:deliveries.length,measured:measured.length,within,outside:measured.length-within,unknown:deliveries.length-measured.length}}),
      counts:total,byType:(['standard','suspended'] as const).map(kind=>{
        const subset=rows.filter(row=>row.type===kind);return {kind,count:subset.length,states:tally(subset)}
      }),heat,trend,causes:distribution(canceled.map(row=>row.reason||'Bilinmiyor')),actors:distribution(canceled.map(row=>row.actor)),
      attributed:rows.filter(row=>(attributions.get(row.id)??[]).some(event=>ms(event.attributed_at)<range.end)).length,
      businesses:t.businesses.filter(row=>staff.role!=='SUPPORT'||ids.has(row.id)).map(row=>({id:str(row.id),name:str(row.name)})),
      categories:staff.role==='SUPPORT'?categories.filter(category=>q.permitted.some(row=>row.packs.some(pack=>pack.category===category))):categories}
  }
  function view(staff:Staff,row:ReturnType<typeof materialize>):ReservationRow{
    const origin=row.row.origin==='website_prototype'||row.row.origin==='synthetic_history'?row.row.origin:undefined
    const quoted=row.row.quoted_total_kurus
    return {id:row.id,code:row.code,date:row.date,student:str(students.get(row.row.student_id)?.display_name),
      business:str(businesses.get(row.row.business_id)?.name),packs:row.packs.map(pack=>str(pack.name)).join(' · '),type:row.type,status:row.status,origin,
      ...(staff.role==='ADMIN'&&row.type==='suspended'?{amount:0}:
        staff.role==='ADMIN'&&origin!=='website_prototype'?{amount:row.items.reduce((sum,line)=>sum+n(line.ordered_quantity)*n(line.unit_price_kurus),0)}:
        staff.role==='ADMIN'&&typeof quoted==='number'?{amount:quoted}:{})}
  }
  function list(staff:Staff,p:URLSearchParams):ReservationList|null{
    if(staff.role==='MARKETING')return null
    const q=filtered(staff,p), page=Number(p.get('page')??1), needle=fold((p.get('q')??'').trim()), order=p.get('sort')??'recent'
    if(!q||!Number.isSafeInteger(page)||page<1||needle.length>100||!['recent','oldest'].includes(order))return null
    const matches=q.rows.filter(row=>!needle||fold(row.code).includes(needle)||fold(str(students.get(row.row.student_id)?.display_name)).includes(needle))
      .sort((a,b)=>(ms(b.date)-ms(a.date))*(order==='recent'?1:-1)||a.id.localeCompare(b.id))
    const size=12, selected=Math.min(page,Math.max(1,Math.ceil(matches.length/size)))
    return {total:matches.length,size,page:selected,rows:matches.slice((selected-1)*size,selected*size).map(row=>view(staff,row))}
  }
  function profile(staff:Staff,id:string,p:URLSearchParams):ReservationDetail|null{
    if(staff.role==='MARKETING')return null
    const range=readOverviewRange(p,asOf)?.range,entry=source.find(row=>row.id===id)
    if(!entry||!range||ms(entry.date)>=range.end)return null
    const allowed=scope(staff,range), visibleCases=allowedCases(id,allowed,range)
    if(allowed&&!visibleCases.length)return null
    const row=materialize(entry,range), admin=staff.role==='ADMIN'
    const timeline=row.history.map(event=>({status:str(event.status),date:str(event.occurred_at)||null,
      actor:actors[str(event.actor_kind)]??null,reason:str(event.reason)||null}))
    if(row.change)timeline.push({status:row.change.status,date:row.change.time,actor:'Personel · demo',reason:row.change.reason})
    const allocationRows=entry.items.flatMap(line=>allocations.get(line.id)??[]).filter(item=>ms(item.allocated_at)<range.end)
    const unitIds=new Set(allocationRows.map(item=>item.unit_id))
    const contributionIds=new Set([...unitIds].map(id=>units.get(id)?.contribution_id).filter(Boolean))
    const invoices=[...contributionIds].flatMap(id=>donations.get(id)??[]).filter(item=>ms(item.occurred_at)<range.end&&['paid','simulated_paid'].includes(str(item.status)))
    const links=(attributions.get(id)??[]).filter(item=>ms(item.attributed_at)<range.end).map(item=>campaignEvents.get(item.touch_event_id)?.campaign_id)
    const verifiedPayments=(payment.get(id)??[]).filter(item=>ms(item.occurred_at)<range.end&&['paid','simulated_paid'].includes(str(item.status)))
    const commission=Math.floor((row.gross*15+50)/100)
    const output:ReservationDetail={...view(staff,row),studentLink:admin||visibleCases.some(ticket=>ticket.student_id===entry.row.student_id)?str(entry.row.student_id)||undefined:undefined,
      businessId:admin||visibleCases.some(ticket=>ticket.business_id===entry.row.business_id)?str(entry.row.business_id)||undefined:undefined,
      lines:entry.items.map(line=>{
        const pack=packs.get(line.package_id)
        return {name:str(pack?.name),image:str(pack?.image_path),contents:(contents.get(line.package_id)??[]).map(item=>str(item.label)),
          ordered:n(line.ordered_quantity),delivered:row.status==='delivered'?row.quantity(line):0,
          ...(admin&&row.type==='suspended'?{price:0}:admin&&entry.row.origin!=='website_prototype'?{price:n(line.unit_price_kurus)}:
            admin&&typeof line.quoted_unit_kurus==='number'?{price:line.quoted_unit_kurus}:{})}
      }),timeline,deliveredAt:Number.isFinite(row.delivered)?row.change?.time??new Date(row.delivered).toISOString():null,
      plannedPickupAt:Number.isFinite(ms(entry.row.scheduled_at_source))?str(entry.row.scheduled_at_source):undefined,
      legacySimulatedDeliveryAt:Number.isFinite(ms(entry.row.legacy_simulated_delivery_at))?str(entry.row.legacy_simulated_delivery_at):undefined,
      window:row.window?{from:str(row.window.starts_at),to:str(row.window.ends_at)}:null,
      cases:visibleCases.map(item=>({label:str(item.category),date:str(item.opened_at)})),
      campaigns:admin?[...new Set(links.map(link=>str(campaigns.get(link)?.name)).filter(Boolean))]:[],
      ...(row.type==='suspended'?{allocation:{units:unitIds.size,legacy:allocationRows.filter(row=>row.legacy_unverified===true).length,
        republished:allocationRows.flatMap(row=>donationEvents.get(row.id)??[]).filter(row=>row.event_kind==='republished'&&ms(row.occurred_at)<range.end).length}}:{})
    }
    if(admin&&(output.origin!=='website_prototype'||row.type==='suspended'||verifiedPayments.length))output.finance={price:output.amount??0,paid:row.type==='suspended'?0:verifiedPayments.length?verifiedPayments.reduce((sum,item)=>sum+n(item.amount_kurus),0):null,
      gross:row.gross,commission,share:row.gross-commission,contribution:invoices.length?invoices.reduce((sum,item)=>sum+n(item.amount_kurus),0):null,
      discount:(redemptions.get(id)??[]).filter(item=>ms(item.used_at)<range.end).reduce((sum,item)=>sum+n(item.discount_kurus),0),
      compensation:visibleCases.flatMap(item=>reviews.get(item.id)??[]).flatMap(item=>coupons.get(item.id)??[])
        .filter(item=>ms(item.approved_at)<range.end&&['approved','redeemed'].includes(str(item.status))).map(item=>n(item.percent))}
    if(admin&&!output.origin&&range.end===fullEnd&&row.status==='reserved'&&row.type==='standard')output.change={version:0}
    return output
  }
  return {overview,list,profile}
}
