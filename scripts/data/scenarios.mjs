import { DAY,HOUR,badge,consent,fictionalName,id,iso,ms,verification } from './seed-core.mjs'

const channels=['kampüs','arkadaş önerisi','sosyal medya','işletme vitrini']
const atLocal=(day,hour,start)=>start+day*DAY+hour*HOUR

export function createScenarios(ctx,sources) {
  const { rows,add,rand,pick,start,cutoff,params }=ctx
  const {packages}=sources
  const deadline=Math.floor((cutoff-start)/DAY)
  const staff={}
  for(const [role,count] of Object.entries(params.staffCounts)){
    if(!['ADMIN','MARKETING','SUPPORT'].includes(role)||!Number.isInteger(count)||count<1)throw Error('Demo rol dağılımı geçersiz')
    const roleRow=add('roles',role,{code:role,label:role})
    staff[role]=Array.from({length:count},(_,i)=>{
      const user=add('staff_profiles',role+':'+i,{display_name:fictionalName(ctx,710+i+Object.keys(staff).length*10)})
      add('staff_roles',role+':'+i,{staff_id:user.id,role_id:roleRow.id,effective_at:iso(start)})
      return user.id
    })
  }
  for(const priority of ['urgent','normal']) add('support_sla_policies',priority,{
    rule_version_id:id('rule_versions','support-sla'),priority,first_reply_minutes:priority==='urgent'?120:1440,clock_basis:'elapsed',
  })
  const studentCount=params.targetStudentCount-rows('students').length
  const students=Array.from({length:studentCount},(_,i)=>{
    const joined=atLocal(i<68?rand(12):rand(Math.max(1,deadline-5)),9,start)
    const at=joined+HOUR
    const row=add('students','G-STU-'+i,{
      display_name:fictionalName(ctx,i),created_at:iso(joined),acquisition_channel:pick(channels),account_status:'active',
    })
    const verified=i<68||rand(7)>0
    verification(ctx,'student',row.id,at,verified)
    add('student_activity_events',row.id+':joined',{student_id:row.id,event_type:'registration',occurred_at:row.created_at})
    if(verified)add('student_activity_events',row.id+':verified',{student_id:row.id,event_type:'verification',occurred_at:iso(at)})
    const grants={}
    for(const channel of ['uygulama','e-posta']){
      const granted=rand(10)<8
      const event=consent(ctx,row.id,channel,granted?'granted':'denied',joined+HOUR/2)
      if(granted) grants[channel]=event.id
    }
    return {id:row.id,joined,verifiedAt:verified?at:null,grants}
  })
  const newVolunteers=params.targetVolunteerCount-rows('volunteers').length
  const volunteers=Array.from({length:newVolunteers},(_,i)=>{
    const joined=atLocal(rand(110),10,start)
    const row=add('volunteers','G-VOL-'+i,{
      display_name:fictionalName(ctx,620+i),email:'destekci-'+(i+1)+'@example.invalid',created_at:iso(joined),
    })
    verification(ctx,'volunteer',row.id,joined+HOUR,i%9!==0)
    return {id:row.id,confirmed:i%9!==0,eligibleAt:joined+HOUR}
  })
  if(volunteers.filter(x=>x.confirmed).length<2) throw Error('En az iki yeni doğrulanmış gönüllü gerekir')
  const additional=params.targetContributionCount-rows('suspended_contributions').length
  const held=Math.ceil(additional*.055)
  const republished=Math.floor(additional*.067)
  const asks=additional-held+republished
  const standard=params.targetReservationCount-rows('reservations').length-asks
  if(additional<1||standard<68*13)throw Error('Hedefler örnek davranış katmanını desteklemiyor')
  const generated=[]
  function offer(key,pkg,starts,ends,verifiedAt) {
    const businessId=id('businesses',pkg.businessId)
    const window=add('pickup_windows',key,{
      business_id:businessId,starts_at:iso(starts),ends_at:iso(ends),verified_at:iso(verifiedAt),
    })
    add('daily_package_availability',key,{
      package_id:id('packages',pkg.id),pickup_window_id:window.id,business_id:businessId,
      offer_quantity:2,available_until:iso(ends),published_at:iso(verifiedAt),
    })
    return window.id
  }
  function reservation({key,student,pkg,booked,starts,ends,kind='standard',state,qty=1,windowId,reference=false, late=false}) {
    const businessId=id('businesses',pkg.businessId)
    const price=kind==='standard'?pkg.priceKurus:0
    const delivered=state==='delivered'?starts+(late?75:25)*60000:null
    const terminal=delivered??(state==='canceled'?booked+HOUR/2:state==='no_show'?ends:null)
    if(booked<student.verifiedAt||booked>cutoff||(terminal!==null&&terminal>cutoff)||starts<booked)
      throw Error('Geçersiz sentetik rezervasyon tarihi '+key)
    const r=add('reservations',key,{
      student_id:student.id,business_id:businessId,pickup_window_id:windowId??offer(key,pkg,starts,ends,booked-60000),
      kind,booked_at:iso(booked),current_status:state,source_eligibility_status:kind==='suspended'?'synthetic_verified':null,
    })
    const item=add('reservation_items',key,{
      reservation_id:r.id,package_id:id('packages',pkg.id),business_id:businessId,kind,
      ordered_quantity:qty,delivered_quantity:delivered?qty:0,unit_price_kurus:price,
      reference_unit_price_kurus:reference?Math.round(price*1.35):null,
      reference_price_verified_at:reference?iso(booked):null,
    })
    add('reservation_status_events',key+':reserved',{
      reservation_id:r.id,status:'reserved',occurred_at:r.booked_at,recorded_at:r.booked_at,actor_kind:'student',
    })
    if(terminal!==null)add('reservation_status_events',key+':terminal',{
      reservation_id:r.id,status:state,occurred_at:iso(terminal),recorded_at:iso(terminal),
      actor_kind:state==='canceled'?'student':'synthetic_service',
      reason:state==='canceled'?'Öğrenci plan değişikliği':state==='no_show'?'Teslim aralığı sona erdi':null,
    })
    if(kind==='standard'&&state!=='reserved')add('payment_records',key,{
      reservation_id:r.id,business_id:businessId,amount_kurus:price*qty,
      status:state==='canceled'?'simulated_void':'simulated_paid',mode:'synthetic',
      occurred_at:iso(state==='canceled'?terminal:booked+60000),
    })
    const result={r,item,student,pkg,booked,delivered,terminal,state,kind}
    generated.push(result)
    return result
  }
  const selectable=students.filter(s=>s.verifiedAt)
  for(let i=0;i<standard;i++){
    const regular=i<68*13
    const regularIndex=i%68
    const s=regular?students[regularIndex]:pick(selectable)
    const packageIndex=(rand(packages.length)+(i%5===0?0:regularIndex%3))%packages.length
    const pkg=packages[packageIndex]
    const cycle=Math.floor(i/68)
    let day=regular?15+cycle*19+rand(10):Math.floor((s.verifiedAt-start)/DAY)+1+
      rand(Math.max(1,deadline-Math.floor((s.verifiedAt-start)/DAY)-1))
    if(!regular&&day>=175&&day<=230&&rand(4)>0)day=Math.min(deadline-1,day+58)
    day=Math.min(deadline-1,day)
    const planned=i>=standard-18
    const booked=planned?cutoff-(30+rand(500))*60000:atLocal(day,10+rand(7),start)
    const starts=planned?cutoff+(6+rand(60))*HOUR:atLocal(day,18+rand(3),start)
    const choice=rand(100)
    const state=planned?'reserved':regular||choice<79?'delivered':choice<90?'canceled':'no_show'
    reservation({key:'G-RES-'+i,student:s,pkg,booked,starts,ends:starts+HOUR,state,
      late:!planned&&i%29===0,qty:regular&&cycle<3&&regularIndex%3===0?2:rand(11)===0?2:1,reference:i%5===0})
  }
  const deliveryCount=(student,at)=>generated.reduce((sum,row)=>
    sum+(row.student.id===student.id&&row.delivered!==null&&row.delivered<at?row.item.delivered_quantity:0),0)
  const holdStart=deadline-33
  for(let i=0;i<additional;i++){
    const key='G-CON-'+i
    const day=holdStart+Math.floor(i/6)
    const pending=i>=additional-held
    const created=pending?cutoff-(60+i%40)*60000:atLocal(day,8,start)
    const publish=created+10*60000
    const donor=pick(volunteers.filter(v=>v.confirmed&&v.eligibleAt<created))
    const pkg=pick(packages)
    const contribution=add('suspended_contributions',key,{
      volunteer_id:donor.id,package_id:id('packages',pkg.id),created_at:iso(created),
      unit_contribution_kurus:pkg.priceKurus,mode:'synthetic',
    })
    add('contribution_payment_records',key,{
      contribution_id:contribution.id,amount_kurus:pkg.priceKurus,status:'simulated_paid',occurred_at:iso(created+5*60000),mode:'synthetic',
    })
    const awaiting=!pending&&i===additional-held-1
    const windowStart=pending||awaiting?cutoff+8*HOUR:atLocal(day,19,start)
    let windowId=offer(key,pkg,windowStart,windowStart+HOUR,publish)
    const unit=add('suspended_package_units',key,{
      contribution_id:contribution.id,package_id:contribution.package_id,ordinal:1,pickup_window_id:windowId,state:'published',
    })
    function log(tag,when,extra={}) {
      add('suspended_package_events',key+':'+tag,{
        contribution_id:contribution.id,unit_id:unit.id,event_kind:tag,occurred_at:iso(when),recorded_at:iso(when),...extra,
      })
    }
    log('contribution_created',created)
    log('payment_simulated',created+5*60000)
    log('published',publish)
    function allocate(suffix,booked,starts,state) {
      const qualified=students.slice(0,68).filter(s=>s.verifiedAt<booked&&deliveryCount(s,booked)>=8)
      const student=pick(qualified)
      const result=reservation({key:'G-ASK-'+i+suffix,student,pkg,booked,starts,ends:starts+HOUR,kind:'suspended',state,windowId})
      const allocation=add('suspended_package_allocations',key+suffix,{
        unit_id:unit.id,reservation_item_id:result.item.id,package_id:unit.package_id,allocated_at:iso(booked),
        ended_at:iso(result.terminal),outcome:state==='reserved'?null:state,
        eligibility_delivered_count:deliveryCount(student,booked),rule_version_id:id('rule_versions','student-badges'),
      })
      add('allocation_requests',key+suffix,{
        student_id:student.id,unit_id:unit.id,request_key:key+suffix,allocation_id:allocation.id,created_at:iso(booked),
      })
      log('allocated'+suffix,booked,{allocation_id:allocation.id,event_kind:'allocated'})
      if(result.terminal)log(state+suffix,result.terminal,{allocation_id:allocation.id,event_kind:state})
      unit.state=({reserved:'allocated',no_show:'withdrawn',canceled:'withdrawn'})[state]??state
      return { allocation,result }
    }
    if(pending)continue
    const booked=created+HOUR
    const retry=i<republished
    const state=awaiting?'reserved':retry?'no_show':i%17===0?'canceled':i%9===0?'no_show':'delivered'
    const first=allocate('',booked,windowStart,state)
    if(retry){
      const reviewed=first.result.terminal+HOUR
      const secondStart=windowStart+DAY
      windowId=offer(key+':reissued',pkg,secondStart,secondStart+HOUR,reviewed)
      unit.pickup_window_id=windowId
      log('republished',reviewed,{allocation_id:first.allocation.id,food_safe:true,available:true,
        pickup_window_id:windowId,evaluated_at:iso(reviewed)})
      allocate(':retry',reviewed+HOUR,secondStart,'delivered')
    }
  }
  // Seeded reservation spans deliberately create repeat activity rather than assigning badges.
  const totals=new Map()
  const byReservation=new Map(rows('reservations').map(r=>[r.id,r]))
  const delivery=new Map(rows('reservation_status_events').filter(e=>e.status==='delivered').map(e=>[e.reservation_id,e.occurred_at]))
  const deliveries=rows('reservation_items').filter(i=>i.delivered_quantity>0).map(i=>({
    item:i,reservation:byReservation.get(i.reservation_id),at:delivery.get(i.reservation_id),
  })).sort((a,b)=>ms(a.at)-ms(b.at)||a.item.id.localeCompare(b.item.id))
  for(const entry of deliveries){
    const studentId=entry.reservation.student_id
    const prev=totals.get(studentId)??0
    const next=prev+entry.item.delivered_quantity
    totals.set(studentId,next)
    if(ctx.provenance[entry.reservation.id].origin==='generated'&&badge(prev)!==badge(next)) {
      add('student_badge_history',entry.item.id+':change',{
        student_id:studentId,previous_badge_code:badge(prev),badge_code:badge(next),delivered_count:next,
        effective_at:entry.at,recorded_at:entry.at,rule_version_id:id('rule_versions','student-badges'),origin:'synthetic_event',
      },'derived',{itemId:entry.item.id})
    }
  }
  const derivedStudents=rows('students').map(s=>{
    const count=totals.get(s.id)??0
    return { studentId:s.id,deliveredPackages:count,badgeCode:badge(count) }
  })
  return {generated,staff,students,volunteers,derivedStudents}
}

