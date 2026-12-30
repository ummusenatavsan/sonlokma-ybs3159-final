
import { createHash } from 'node:crypto'
import type { Facts } from './connectedReads.ts'
import type { Row, Tables } from './demoStaff.ts'

type Gift=Row & { occupied_units?:number[] }
type Snapshot={asOf:string;tables:Tables;orders:Row[];webStudents?:Row[];webGifts?:Gift[];webClaims?:Row[]}
export type WebFeedback={cases:Row[];reviews:Row[]}
const uid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const date=(value:Row[string])=>typeof value==='string'?Date.parse(value):NaN
const amount=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0
const unitKey=(contribution:string,no:number)=>{
  const key=createHash('sha256').update('sunlokma-web-unit:'+contribution+':'+no).digest('hex')
  return [key.slice(0,8),key.slice(8,12),key.slice(12,16),key.slice(16,20),key.slice(20,32)].join('-')
}
const verificationStates:Record<string,string>={approved:'verified',pending:'pending',rejected:'rejected',
  resubmit_required:'resubmit_required',not_submitted:'not_submitted'}

export function mergeSunumSnapshot(input:Snapshot):Facts {
  const cutoff=Date.parse(input.asOf)
  const {webStudents=[],webGifts=[],webClaims=[]}=input
  if(!Number.isFinite(cutoff)||[input.orders,webStudents,webGifts,webClaims].some(rows=>!Array.isArray(rows)||rows.length>1000))
    throw new Error('Sunum veri sözleşmesi doğrulanamadı.')
  const t=Object.fromEntries(Object.entries(input.tables).map(([key,rows])=>[key,[...rows]])) as Tables
  t.reservations=t.reservations.map(row=>({...row,origin:'synthetic_history'}))
  const catalog=(entity:string)=>new Map(t.source_id_map.filter(row=>row.source_entity===entity)
    .map(row=>[row.source_id,row.target_id]))
  const shops=catalog('catalog.businesses'), products=catalog('catalog.packages')
  const packages=new Map(t.packages.map(row=>[row.id,row]))
  const reservations=new Set(t.reservations.map(row=>row.id))
  const students=new Set(t.students.map(row=>row.id))
  const websiteStudents=new Set<string>()
  const linkedClaims=new Map<string,{id:string;student:string;packageId:Row[string];status:string;delivered:Row[string];canceled:Row[string]}>()
  let excluded=0
  const observeStudent=(id:string,createdAt:Row[string])=>{
    if(!uid.test(id)||!Number.isFinite(date(createdAt)))throw new Error('Web öğrenci kimliği doğrulanamadı.')
    if(students.has(id)&&!websiteStudents.has(id))throw new Error('Öğrenci kapsamları çakışıyor.')
    if(websiteStudents.has(id))return
    students.add(id)
    websiteStudents.add(id)
    t.students.push({id,display_name:'Prototip öğrenci '+id.slice(0,8),
      created_at:createdAt,account_status:'active',origin:'website_prototype'})
  }
  for(const row of webStudents){
    const id=String(row.id)
    if(websiteStudents.has(id))throw new Error('Mükerrer web öğrenci kimliği.')
    observeStudent(id,row.created_at)
    const status=verificationStates[String(row.verification_status)]
    if(!status)continue
    const occurred=date(row.verification_at)
    const historical=occurred>=date(row.created_at)&&occurred<cutoff
    t.student_verification_events.push({student_id:id,status,occurred_at:historical?row.verification_at:null,
      recorded_at:new Date(cutoff-1).toISOString(),origin:'website_prototype'})
  }
  function addOrder(order:Row){
    const id=String(order.id), student=String(order.student_id)
    if(!uid.test(id)||!uid.test(student)||reservations.has(id))throw new Error('Tekil rezervasyon kimliği doğrulanamadı.')
    reservations.add(id)
    const shop=shops.get(order.shop_code),pack=packages.get(products.get(order.product_code))
    const booked=date(order.booked_at),canceled=date(order.canceled_at)
    const confirmed=order.pickup_confirmed_at===order.delivered_at && Number.isFinite(date(order.pickup_confirmed_at))
    const simulated=order.pickup_simulated===true
    const delivery=simulated?null:order.delivered_at
    const delivered=date(delivery)
    const quantity=Number(order.quantity)
    if(!shop||!pack||pack.business_id!==shop||!Number.isFinite(booked)||!Number.isFinite(date(order.student_created_at))||
        !Number.isSafeInteger(quantity)||quantity<1||
        (delivery!=null&&!(delivered>=booked))||
        (order.canceled_at!=null&&!(canceled>=booked))||
        (Number.isFinite(delivered)&&Number.isFinite(canceled))){excluded++;return}
    observeStudent(student,order.student_created_at)
    const status=Number.isFinite(delivered)?'delivered':Number.isFinite(canceled)?'canceled':'reserved'
    const kind=order.suspended===true?'suspended':'standard'
    const storePayment=kind==='standard' && quantity===1 && status==='delivered' && confirmed && amount(order.store_payment_kurus)
      && order.store_payment_kurus===order.quoted_total_kurus ? order.store_payment_kurus : null
    t.reservations.push({id,student_id:student,business_id:shop,kind,booked_at:order.booked_at,
      scheduled_at_source:order.pickup_at,current_status:simulated?'unknown':status,origin:'website_prototype',
      quoted_total_kurus:kind==='suspended'?0:amount(order.quoted_total_kurus)?order.quoted_total_kurus:null,
      legacy_simulated_delivery_at:simulated?order.delivered_at:null})
    // Web revenue requires both an explicit pickup and the scoped store-payment simulation.
    t.reservation_items.push({id,reservation_id:id,package_id:pack.id,business_id:shop,kind,ordered_quantity:quantity,
      delivered_quantity:status==='delivered'?quantity:0,unit_price_kurus:storePayment??0,
      quoted_unit_kurus:kind==='suspended'?0:amount(order.quoted_unit_kurus)?order.quoted_unit_kurus:null})
    t.reservation_status_events.push({reservation_id:id,status:'reserved',occurred_at:order.booked_at})
    if(status!=='reserved')t.reservation_status_events.push({reservation_id:id,status,
      occurred_at:status==='delivered'?delivery:order.canceled_at})
    if(storePayment!==null) (t.payment_records??=[]).push({reservation_id:id,status:'simulated_paid',
      amount_kurus:storePayment,occurred_at:delivery,mode:'simulation',origin:'website_prototype'})
    if(order.claim_id){
      const claim=String(order.claim_id)
      if(kind!=='suspended'||!uid.test(claim)||linkedClaims.has(claim))throw new Error('Askıda rezervasyon bağı tekil değil.')
      linkedClaims.set(claim,{id,student,packageId:pack.id,status,delivered:delivery,canceled:order.canceled_at})
    }
  }
  input.orders.forEach(addOrder)
  const gifts=new Map<string,{row:Gift;packageId:Row[string];units:string[];occupied:Set<number>}>()
  const knownDonors=new Set(t.volunteers.map(row=>row.id))
  const prototypeDonors=new Set<string>()
  const giftIds=new Set(t.suspended_contributions.map(row=>row.id))
  const unitIds=new Set(t.suspended_package_units.map(row=>row.id))
  let projectedUnits=0
  for(const row of webGifts){
    const id=String(row.id),donor=String(row.donor_id)
    const shop=shops.get(row.shop_code),pack=packages.get(products.get(row.product_code))
    const quantity=row.quantity
    if(!uid.test(id)||!uid.test(donor)||giftIds.has(id)||knownDonors.has(donor)&&!prototypeDonors.has(donor))
      throw new Error('Web katkı veya gönüllü kimliği çakışıyor.')
    if(!shop||!pack||pack.business_id!==shop||!amount(quantity)||quantity<1||
      !amount(row.simulated_kurus)||!Number.isFinite(date(row.booked_at))){excluded++;continue}
    projectedUnits+=quantity
    if(projectedUnits>5000)throw new Error('Web askıda paket inceleme sınırı aşıldı.')
    const occupied=new Set(row.occupied_units??[])
    if([...occupied].some(no=>!amount(no)||no<1||no>quantity))throw new Error('Askıda paket birim bağı geçersiz.')
    giftIds.add(id)
    if(!prototypeDonors.has(donor)){
      prototypeDonors.add(donor)
      t.volunteers.push({id:donor,display_name:'Prototip gönüllü '+donor.slice(0,8),
        created_at:row.verified_at??row.booked_at,origin:'website_prototype'})
    }
    t.suspended_contributions.push({id,volunteer_id:donor,package_id:pack.id,business_id:shop,
      created_at:row.booked_at,origin:'website_prototype'})
    if(row.simulated_kurus>0||row.no_payment_simulation===true)t.contribution_payment_records.push({contribution_id:id,status:'simulated_paid',
      amount_kurus:row.simulated_kurus,occurred_at:row.booked_at,origin:'website_prototype'})
    const units=Array.from({length:quantity},(_,index)=>unitKey(id,index+1))
    units.forEach((unit,index)=>{
      if(unitIds.has(unit))throw new Error('Askıda paket birim kimliği çakışıyor.')
      unitIds.add(unit)
      t.suspended_package_units.push({id:unit,contribution_id:id,package_id:pack.id,origin:'website_prototype'})
      if(!occupied.has(index+1)&&row.available===true)t.suspended_package_events.push({unit_id:unit,event_kind:'published',
        contribution_id:id,occurred_at:new Date(cutoff-1).toISOString(),origin:'website_prototype'})
    })
    gifts.set(id,{row,packageId:pack.id,units,occupied})
  }
  const allocationIds=new Set(t.suspended_package_allocations.map(row=>row.id))
  const seenUnits=new Set<string>()
  for(const row of webClaims){
    const id=String(row.id),student=String(row.student_id),gift=gifts.get(String(row.donation_id))
    if(!gift||!websiteStudents.has(student)||!amount(row.unit_no)||!gift.occupied.has(row.unit_no)){excluded++;continue}
    const unit=gift.units[row.unit_no-1]
    if(!uid.test(id)||allocationIds.has(id)||seenUnits.has(unit)||!Number.isFinite(date(row.claimed_at))||
      row.delivered_at!=null&&!(date(row.delivered_at)>=date(row.claimed_at)))throw new Error('Askıda paket tahsisi tekil ve tutarlı değil.')
    seenUnits.add(unit)
    allocationIds.add(id)
    let linked=linkedClaims.get(id)
    if(!linked){
      const profile=t.students.find(person=>person.id===student)
      addOrder({id,student_id:student,student_created_at:profile?.created_at,shop_code:gift.row.shop_code,
        product_code:gift.row.product_code,booked_at:row.claimed_at,pickup_at:row.pickup_at,delivered_at:row.delivered_at,
        quantity:1,suspended:true,claim_id:id})
      linked=linkedClaims.get(id)
    }
    if(!linked||linked.student!==student||linked.packageId!==gift.packageId)throw new Error('Askıda paket ve rezervasyon bağı tutarsız.')
    const delivered=linked.status==='delivered',canceled=linked.status==='canceled'
    t.suspended_package_allocations.push({id,unit_id:unit,reservation_item_id:linked.id,allocated_at:row.claimed_at,
      ended_at:delivered?linked.delivered:canceled?linked.canceled:null,outcome:delivered?'delivered':canceled?'canceled':null,
      origin:'website_prototype'})
  }
  return {asOf:input.asOf,tables:t,synthetic:true,scopeNote:
    'Tarihsel sentetik veriler ve güncel web prototip kayıtları. Web finansı yalnız kodla teslimi ve işletmede ödeme simülasyonu teyit edilen standart kayıtları içerir.'+
    (excluded?' Eşleştirme veya olay kanıtı bekleyen kayıt: '+excluded+'.':'')}
}

export function mergeWebFeedback(facts:Facts,feedback:WebFeedback,role:'ADMIN'|'SUPPORT'):Facts {
  const tables={...facts.tables}
  for(const key of ['reservations','reservation_status_events','support_tickets','support_assignments','support_status_events','support_sla_commitments'])
    tables[key]=[...(tables[key]??[])]
  const normalPolicy=tables.support_sla_policies?.find(row=>row.priority==='normal'&&row.clock_basis==='elapsed'&&row.first_reply_minutes===1440)
  const knownCases=new Set(tables.support_tickets.map(row=>row.id))
  const bookings=new Set(tables.reservations.map(row=>row.id))
  for(const row of feedback.cases){
    if(!uid.test(String(row.id))||knownCases.has(row.id)||!uid.test(String(row.reservation_id))||
      !uid.test(String(row.staff_id))||!Number.isFinite(date(row.opened_at)))throw new Error('Web talep bağlantısı geçersiz.')
    if(!bookings.has(row.reservation_id)){
      if(role==='ADMIN')continue
      bookings.add(row.reservation_id)
      const status=row.delivered_at?'delivered':row.canceled_at?'canceled':'reserved'
      tables.reservations.push({id:row.reservation_id,kind:row.kind,booked_at:row.booked_at,current_status:status,
        origin:'website_prototype'})
      tables.reservation_status_events.push({reservation_id:row.reservation_id,status:'reserved',occurred_at:row.booked_at})
      if(status!=='reserved')tables.reservation_status_events.push({reservation_id:row.reservation_id,status,
        occurred_at:row.delivered_at??row.canceled_at})
    }
    knownCases.add(row.id)
    tables.support_tickets.push({id:row.id,reservation_id:row.reservation_id,category:row.category,priority:'normal',
      current_status:'open',opened_at:row.opened_at,origin:'website_prototype'})
    tables.support_assignments.push({id:row.id,ticket_id:row.id,staff_id:row.staff_id,assigned_at:row.opened_at})
    tables.support_status_events.push({id:row.id,ticket_id:row.id,status:'open',occurred_at:row.opened_at})
    if(normalPolicy)tables.support_sla_commitments.push({ticket_id:row.id,policy_id:normalPolicy.id,
      first_reply_due_at:new Date(date(row.opened_at)+86400000).toISOString()})
  }
  if(role==='ADMIN'){
    const shops=new Map(tables.source_id_map.filter(row=>row.source_entity==='catalog.businesses')
      .map(row=>[row.source_id,row.target_id]))
    tables.web_review_signals=feedback.reviews.flatMap(row=>{
      const business=shops.get(row.shop_code)
      return business&&uid.test(String(row.id))&&Number.isFinite(date(row.occurred_at))&&
        ['positive','neutral','negative'].includes(String(row.sentiment))?
        [{id:row.id,business_id:business,sentiment:row.sentiment,occurred_at:row.occurred_at}]:[]
    })
  }
  return {...facts,tables}
}
