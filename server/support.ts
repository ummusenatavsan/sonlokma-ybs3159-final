import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { complaintRules } from './businesses.ts'
import { demoJournal } from './demoJournal.ts'
import { demoDirectory,type Row,type Staff,type Tables } from './demoStaff.ts'
import { demoAnalysisAsOf,readOverviewRange } from './overviewDates.ts'
import type { ServiceRisk } from '../src/domain/predictions.ts'
import { ticketStates,priorities,slaStates,queueScopes,type Ticket,type TicketDetail,type TicketList,type TicketState,type SlaState,type SupportOverview } from '../src/domain/support.ts'


const hour=3600000
const str=(value:unknown)=>typeof value==='string'?value:''
const at=(value:unknown)=>Date.parse(str(value))
const keyed=(rows:Row[])=>new Map(rows.map(row=>[row.id,row]))
function group(rows:Row[],key:string){
  const result=new Map<Row[string],Row[]>()
  for(const row of rows)result.set(row[key],[...(result.get(row[key])??[]),row])
  return result
}
const order=(rows:Row[],key:string,end:number)=>rows.filter(row=>at(row[key])<end).sort((a,b)=>at(a[key])-at(b[key]))
const ratio=(n:number,d:number)=>d?n/d:null
function median(values:(number|null)[]){
  const items=values.filter((value):value is number=>value!==null).sort((a,b)=>a-b)
  return items.length?(items[Math.floor((items.length-1)/2)]+items[Math.ceil((items.length-1)/2)])/2:null
}
const rule=(value:unknown)=>complaintRules[str(value) as keyof typeof complaintRules]
const labels:Record<string,string>={...Object.fromEntries(Object.entries(complaintRules).map(([id,row])=>[id,row.label])),
  contribution_info:'Katkı bilgisi',reservation_question:'Rezervasyon sorusu'}
const categoryLabel=(id:string)=>labels[id]??id.charAt(0).toLocaleUpperCase('tr')+id.slice(1)
export function classifySla(due:number,first:number,asOf:number):SlaState{
  if(!Number.isFinite(due))return 'unknown'
  if(Number.isFinite(first))return first<=due?'on_time':'late'
  return asOf>=due?'overdue':'waiting'
}

type Event={id:string;actor:string;date:string;action:string;reason:string;previous?:string;next?:string}
type Entry={id:string;version:number;events:Event[];status?:Row;assignment?:Row;messages:Row[];review?:Row;trust?:Row;coupon?:Row}
const eventLabels:Record<string,string>={respond:'Demo yanıtı',assign:'Personel ataması',transition:'Durum değişikliği',
  'review-complaint':'Şikâyet incelemesi','propose-compensation':'Telafi önerisi','decide-compensation':'Telafi kararı'}
const transitions:Record<TicketState,TicketState[]>={open:['in_progress'],in_progress:['resolved'],resolved:['in_progress']}
export function createSupport(root:string|null,t:Tables,staff:Map<string,Staff>,now:()=>number,asOf=demoAnalysisAsOf,replyEvidence=true){
  const cutoff=Date.parse(asOf)
  const journal=root===null?null:demoJournal<Entry>(resolve(demoDirectory(root),'support-changes.json'),row=>row.id)
  const tickets=keyed(t.support_tickets), students=keyed(t.students), businesses=keyed(t.businesses)
  const projectedReplies=group(t.support_first_replies??[],'ticket_id')
  const volunteers=keyed(t.volunteers), reservations=keyed(t.reservations), items=group(t.reservation_items,'reservation_id')
  const reservationEvents=group(t.reservation_status_events,'reservation_id')
  const responses=group(t.satisfaction_responses,'ticket_id')
  const policies=keyed(t.support_sla_policies), commitments=new Map(t.support_sla_commitments.map(row=>[row.ticket_id,row]))
  const categories=[...new Set(t.support_tickets.map(row=>str(row.category)))].sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b),'tr'))
  const codes=new Map(t.support_tickets.map((row,index)=>[row.id,'DST-'+String(index+1).padStart(3,'0')]))
  let data=t
  let statusEvents=group(t.support_status_events,'ticket_id'), messages=group(t.support_messages,'ticket_id')
  let assignments=group(t.support_assignments,'ticket_id'), reviews=group(t.complaint_reviews,'ticket_id')
  let coupons=group(t.compensation_coupons,'complaint_review_id')
  function rebuild(){
    const changes=journal?.values()??[]
    const replacementAssignments=new Map(changes.filter(row=>row.assignment).map(row=>[row.id,row.assignment!]))
    data={...t,
      support_status_events:[...t.support_status_events,...changes.flatMap(row=>row.status?[row.status]:[])],
      support_messages:[...t.support_messages,...changes.flatMap(row=>row.messages)],
      support_assignments:[...t.support_assignments.map(row=>replacementAssignments.has(str(row.ticket_id))&&!row.ended_at&&!row.unassigned_at?
        {...row,ended_at:replacementAssignments.get(str(row.ticket_id))!.assigned_at}:row),...replacementAssignments.values()],
      complaint_reviews:[...t.complaint_reviews,...changes.flatMap(row=>row.review?[row.review]:[])],
      business_trust_events:[...t.business_trust_events,...changes.flatMap(row=>row.trust?[row.trust]:[])],
      compensation_coupons:[...t.compensation_coupons,...changes.flatMap(row=>row.coupon?[row.coupon]:[])],
    }
    statusEvents=group(data.support_status_events,'ticket_id');messages=group(data.support_messages,'ticket_id')
    assignments=group(data.support_assignments,'ticket_id');reviews=group(data.complaint_reviews,'ticket_id')
    coupons=group(data.compensation_coupons,'complaint_review_id')
  }
  rebuild()
  const ownerAt=(id:Row[string],end:number)=>order(assignments.get(id)??[],'assigned_at',end).filter(row=>
    (!row.ended_at||at(row.ended_at)>=end)&&(!row.unassigned_at||at(row.unassigned_at)>=end)).at(-1)
  const permitted=(actor:Staff,id:Row[string])=>actor.role==='ADMIN'||actor.role==='SUPPORT'&&ownerAt(id,Infinity)?.staff_id===actor.id
  const reviewAt=(id:Row[string],end:number)=>order(reviews.get(id)??[],'reviewed_at',end).at(-1)
  function state(row:Row,end:number):TicketState{
    const value=order(statusEvents.get(row.id)??[],'occurred_at',end).at(-1)?.status
    return (value??(end>=cutoff?row.current_status:'open')) as TicketState
  }
  function ticket(row:Row,end:number,asOf:number):Ticket{
    const opened=at(row.opened_at)
    const owner=ownerAt(row.id,end)
    const policy=policies.get(commitments.get(row.id)?.policy_id)
    const minutes=row.priority==='urgent'?120:row.priority==='normal'?1440:null
    const due=minutes&&policy&&policy.priority===row.priority&&policy.clock_basis==='elapsed'&&policy.first_reply_minutes===minutes&&
      at(commitments.get(row.id)?.first_reply_due_at)===opened+minutes*60000?opened+minutes*60000:NaN
    const human=!replyEvidence?undefined:(t.support_first_replies
      ?order(projectedReplies.get(row.id)??[],'occurred_at',end)[0]
      :order(messages.get(row.id)??[],'occurred_at',end).find(message=>message.actor_kind==='staff'&&message.is_public===true&&
        staff.has(str(message.staff_id))&&at(message.occurred_at)>=opened))
    const first=at(human?.occurred_at)
    const status=state(row,end)
    const resolution=status==='resolved'?order(statusEvents.get(row.id)??[],'occurred_at',end).filter(event=>
      event.status==='resolved'&&at(event.occurred_at)>=opened).at(-1):undefined
    const resolved=at(resolution?.occurred_at)
    const rating=status==='resolved'?order(responses.get(row.id)??[],'received_at',end).filter(item=>
      typeof item.score==='number'&&item.score>=1&&item.score<=5&&(!resolution||at(item.received_at)>=resolved)).at(-1):undefined
    const business=businesses.get(row.business_id)
    return {id:str(row.id),code:codes.get(row.id)!,category:categoryLabel(str(row.category)),priority:row.priority as Ticket['priority'],status,
      ownerId:str(owner?.staff_id)||undefined,owner:staff.get(str(owner?.staff_id))?.name,opened:str(row.opened_at),
      due:Number.isFinite(due)?new Date(due).toISOString():null,first:human?str(human.occurred_at):null,
      replyHours:Number.isFinite(first)?(first-opened)/hour:null,resolved:resolution?str(resolution.occurred_at):null,
      resolveHours:Number.isFinite(resolved)?(resolved-opened)/hour:null,sla:replyEvidence?classifySla(due,first,asOf):'unknown',
      business:business?{id:str(business.id),name:str(business.name)}:undefined,
      rating:rating?{score:Number(rating.score),date:str(rating.received_at)}:undefined}
  }
  function select(actor:Staff,p:URLSearchParams){
    const range=readOverviewRange(p,asOf)?.range
    if(!range)return null
    const end=range.end===cutoff?Infinity:range.end
    const status=p.get('status'),priority=p.get('priority'),sla=p.get('sla'),category=p.get('category'),person=p.get('staff')
    const scope=p.get('scope'),rating=p.get('rating')
    if((scope&&!Object.hasOwn(queueScopes,scope))||(rating&&!/^[1-5]$/.test(rating)))return null
    if((status&&!Object.hasOwn(ticketStates,status))||(priority&&!Object.hasOwn(priorities,priority))||
      (sla&&!Object.hasOwn(slaStates,sla))||(category&&!categories.includes(category))||
      (person&&(actor.role!=='ADMIN'||!staff.has(person))))return null
    const search=(p.get('q')??'').trim().toLocaleUpperCase('tr'),business=p.get('business')
    if(search.length>40||(business&&!businesses.has(business)))return null
    const scoped=t.support_tickets.filter(row=>permitted(actor,row.id)&&at(row.opened_at)<range.end&&
      (!category||row.category===category)&&(!priority||row.priority===priority)&&(!business||row.business_id===business))
      .map(row=>({raw:row,view:ticket(row,end,range.end)})).filter(({view})=>(!status||view.status===status)&&(!sla||view.sla===sla)&&
        (!person||view.ownerId===person)&&(!search||view.code.includes(search)))
    const openedInRange=(row:Ticket)=>at(row.opened)>=range.start
    const targetInRange=(row:Ticket)=>at(row.due)>=range.start&&at(row.due)<range.end
    const slaRows=scoped.filter(({view})=>targetInRange(view)||
      (openedInRange(view)&&(view.sla==='waiting'||view.sla==='unknown')))
    const cohort=sla||scope==='measured'?slaRows:scoped.filter(({view})=>openedInRange(view))
    const rows=cohort.filter(({view})=>{
      if(rating&&view.rating?.score!==Number(rating))return false
      switch(scope){
        case 'active':return view.status!=='resolved'
        case 'unanswered':return view.status!=='resolved'&&view.first===null
        case 'measured':return isMeasured(view)
        case 'replied':return view.replyHours!==null
        case 'resolved':return view.resolveHours!==null
        default:return true
      }
    })
    return {range,end,rows,slaRows}
  }
  const isMeasured=(row:Ticket)=>['on_time','late','overdue'].includes(row.sla)
  function overview(actor:Staff,p:URLSearchParams):SupportOverview|null{
    const context=select(actor,p)
    if(!context)return null
    const {range,end,rows,slaRows}=context
    const views=rows.map(row=>row.view)
    const dueViews=slaRows.map(row=>row.view)
    const met=dueViews.filter(row=>row.sla==='on_time').length,measured=dueViews.filter(isMeasured).length
    const resolved=views.filter(row=>row.status==='resolved'), active=views.filter(row=>row.status!=='resolved')
    const scores=resolved.flatMap(row=>row.rating?[row.rating.score]:[])
    const complaints=Object.entries(complaintRules).map(([key,value])=>{
      const related=rows.filter(row=>row.raw.category===key).map(({raw})=>reviewAt(raw.id,end))
      const verified=related.filter(row=>row?.status==='verified').length
      return {key,label:value.label,verified,pending:related.filter(row=>!row).length,
        unverified:related.filter(row=>row&&row.status!=='verified').length,impact:verified*value.drop}
    })
    const options=t.support_tickets.filter(row=>permitted(actor,row.id))
    const names=new Set(options.map(row=>row.business_id))
    return {from:range.from,to:range.to,met,measured,
      metrics:[{label:'Destek talebi',value:views.length},{label:'Açık ve işlemde',value:active.length},
        {label:'İlk yanıt bekliyor',value:replyEvidence?active.filter(row=>row.first===null).length:null},
        {label:'İlk yanıt SLA başarısı',value:ratio(met,measured),unit:'percent'},
        {label:'Medyan ilk yanıt',value:median(views.map(row=>row.replyHours)),unit:'hours'},
        {label:'Medyan çözüm',value:median(resolved.map(row=>row.resolveHours)),unit:'hours'}],
      approaching:active.filter(row=>row.sla==='waiting'&&at(row.due)-range.end<=2*hour).length,
      overdue:active.filter(row=>row.sla==='overdue').length,
      sla:(['urgent','normal'] as const).map(priority=>({priority,counts:Object.fromEntries(Object.keys(slaStates).map(key=>
        [key,dueViews.filter(row=>row.priority===priority&&row.sla===key).length])) as Record<SlaState,number>})),
      complaints,satisfaction:{count:scores.length,eligible:resolved.length,mean:ratio(scores.reduce((a,b)=>a+b,0),scores.length),
        counts:[1,2,3,4,5].map(score=>scores.filter(value=>value===score).length)},
      filters:{categories:[...new Set(options.map(row=>str(row.category)))],businesses:[...names].flatMap(id=>{
        const row=businesses.get(id);return row?[{id:str(id),name:str(row.name)}]:[]
      }),staff:actor.role==='ADMIN'?[...staff.values()].filter(row=>row.active&&row.role==='SUPPORT').map(({id,name})=>({id,name})):[]},
      ...(actor.role==='ADMIN'?{workload:[...staff.values()].filter(row=>row.role==='SUPPORT').map(person=>{
        const own=views.filter(row=>row.ownerId===person.id)
        return {id:person.id,name:person.name,open:own.filter(row=>row.status==='open').length,
          inProgress:own.filter(row=>row.status==='in_progress').length,resolved:own.filter(row=>row.status==='resolved').length,
          urgent:own.filter(row=>row.priority==='urgent').length,met:own.filter(row=>row.sla==='on_time').length,measured:own.filter(isMeasured).length}
      })}:{})}
  }
  function list(actor:Staff,p:URLSearchParams):TicketList|null{
    const context=select(actor,p),page=Number(p.get('page')??'1')
    if(!context||!Number.isSafeInteger(page)||page<1)return null
    const rows=context.rows.map(entry=>entry.view).sort((a,b)=>at(b.opened)-at(a.opened))
    const size=9,actual=Math.min(page,Math.max(1,Math.ceil(rows.length/size)))
    const counts={open:0,in_progress:0,resolved:0}
    for(const row of rows)counts[row.status]++
    return {rows:rows.slice((actual-1)*size,actual*size),page:actual,total:rows.length,size,counts}
  }
  function reservationFor(row:Row){
    const reservation=reservations.get(row.reservation_id)
    return reservation?.business_id===row.business_id&&reservation?.student_id===row.student_id?reservation:undefined
  }
  function compensationBase(row:Row){
    const reservation=reservationFor(row)
    if(reservation?.kind!=='standard'||!['delivered','canceled'].includes(str(reservation.current_status)))return 0
    return (items.get(reservation.id)??[]).reduce((total,item)=>total+Number(item.unit_price_kurus??0)*
      Number((reservation.current_status==='delivered'?item.delivered_quantity:item.ordered_quantity)??0),0)
  }
  function detail(actor:Staff,id:string,p=new URLSearchParams()):TicketDetail|null{
    const row=tickets.get(id),range=readOverviewRange(p,asOf)?.range
    if(!row||!permitted(actor,id)||!range||at(row.opened_at)>=range.end)return null
    const current=range.end===cutoff,end=current?Infinity:range.end
    const view=ticket(row,end,range.end),entry=current?journal?.get(id):undefined,policy=rule(row.category),review=reviewAt(id,end)
    const coupon=(coupons.get(review?.id)??[]).find(row=>at(row.proposed_at??row.approved_at)<end)
    const actions:string[]=[]
    if(current){
      if(view.status!=='resolved')actions.push('respond')
      actions.push('transition')
      if(actor.role==='ADMIN'){
        actions.push('assign')
        if(policy&&!review&&reservationFor(row))actions.push('review-complaint')
        if(coupon?.status==='pending')actions.push('decide-compensation')
      }
      if(review?.status==='verified'&&compensationBase(row)>0&&(!coupon||coupon.status==='changes'))actions.push('propose-compensation')
    }
    const student=students.get(row.student_id),volunteer=volunteers.get(row.volunteer_id),reservation=reservations.get(row.reservation_id)
    const reservationStatus=reservation&&(current?reservation.current_status:
      order(reservationEvents.get(reservation.id)??[],'occurred_at',end).at(-1)?.status)
    const historic=order(statusEvents.get(id)??[],'occurred_at',end).filter(event=>!event.demo)
    const timeline:TicketDetail['history']=historic.map((event,index)=>({id:str(event.id),date:str(event.occurred_at),actor:'Kaynak kaydı',
      label:'Durum',previous:str(historic[index-1]?.status),next:str(event.status)}))
    if(review&&!review.demo)timeline.push({id:str(review.id),date:str(review.reviewed_at),actor:staff.get(str(review.reviewer_staff_id))?.name??'Kaynak kaydı',label:'Şikâyet incelemesi',next:'verified'})
    if(coupon&&!coupon.demo)timeline.push({id:str(coupon.id),date:str(coupon.approved_at),actor:staff.get(str(coupon.approved_by))?.name??'Kaynak kaydı',label:'Telafi kararı',next:str(coupon.status)})
    for(const event of entry?.events??[])timeline.push({...event,actor:staff.get(event.actor)?.name??'Personel',label:eventLabels[event.action],
      previous:event.action==='assign'?staff.get(event.previous??'')?.name??'Atanmamış':event.previous,
      next:event.action==='assign'?staff.get(event.next??'')?.name:event.next})
    return {...view,version:entry?.version??0,actions,transitions:transitions[view.status]??[],
      messages:order(messages.get(id)??[],'occurred_at',end).filter(message=>message.is_public===true).map(message=>({
        id:str(message.id),date:str(message.occurred_at),actor:staff.get(str(message.staff_id))?.name??'Kaynak kaydı',text:str(message.message)})),
      history:timeline.sort((a,b)=>at(a.date)-at(b.date)),
      complaint:policy?{status:str(review?.status)||'pending',label:policy.label,drop:policy.drop,percent:policy.coupon,reason:str(review?.reason)||undefined}:undefined,
      compensation:coupon?{status:str(coupon.status),percent:Number(coupon.percent),amount:typeof coupon.amount_kurus==='number'?coupon.amount_kurus:null,reason:str(coupon.reason)||undefined}:undefined,
      student:student?{id:str(student.id),name:str(student.display_name)}:undefined,
      volunteer:volunteer?{name:actor.role==='ADMIN'?str(volunteer.display_name):'İlişkili gönüllü'}:undefined,
      reservation:reservation?{id:str(reservation.id),kind:str(reservation.kind),bookedAt:str(reservation.booked_at),status:str(reservationStatus)}:undefined}
  }
  function apply(actor:Staff,id:string,action:string,input:unknown,activeStaff:(id:string)=>Staff|undefined){
    if(!journal)return {status:503,error:'Bağlantılı yazma işlemi PostgreSQL üzerinden yürütülür.'}
    const current=detail(actor,id)
    if(!current)return {status:404,error:'Talep bulunamadı.'}
    const body=input&&typeof input==='object'?input as Record<string,unknown>:{}
    if(body.version!==current.version)return {status:409,error:'Talep değişti. Güncel sürümü açın.'}
    if(!current.actions.includes(action))return {status:403,error:'Bu işlem talebin durumuna veya rolünüze uygun değil.'}
    const reason=str(body.reason).trim(),message=str(body.message).trim(),decision=str(body.decision)
    if(action==='respond'?(message.length<5||message.length>900):(reason.length<5||reason.length>240))
      return {status:400,error:'Geçerli bir demo yanıtı veya gerekçe girin.'}
    const row=tickets.get(id)!,policy=rule(row.category),prior=journal.get(id)
    const entry:Entry={...prior,id,version:current.version+1,events:[...(prior?.events??[])],messages:[...(prior?.messages??[])]}
    const date=new Date(Math.max(cutoff,now())).toISOString()
    const event:Event={id:randomUUID(),actor:actor.id,date,reason:reason||'Yerel demo yanıtı kaydedildi.',action,
      previous:current.status,next:current.status}
    const fail=(error:string)=>({status:409,error})
    if(action==='respond')entry.messages.push({id:event.id,ticket_id:id,staff_id:actor.id,actor_kind:'staff',is_public:true,message,occurred_at:date,demo:true})
    if(action==='transition'){
      if(!current.transitions.includes(decision as TicketState))return fail('Geçersiz destek durumu geçişi.')
      event.next=decision
      entry.status={id:event.id,ticket_id:id,status:decision,occurred_at:date,demo:true}
    }
    if(action==='assign'){
      const next=activeStaff(decision)
      if(!next?.active||next.role!=='SUPPORT'||next.id===current.ownerId)return fail('Etkin ve farklı bir destek personeli seçin.')
      event.previous=current.ownerId;event.next=next.id
      entry.assignment={id:event.id,ticket_id:id,staff_id:next.id,assigned_at:date,demo:true}
    }
    if(action==='review-complaint'){
      if(!['verified','unverified'].includes(decision)||!policy)return fail('Geçerli bir şikâyet kararı seçin.')
      const reservation=reservationFor(row)
      if(decision==='verified'&&row.category==='package_canceled'&&
        !(reservationEvents.get(reservation?.id)??[]).some(event=>event.status==='canceled'&&event.actor_kind==='business'))
        return fail('İşletme kaynaklı iptal için işletme olay kanıtı gerekli.')
      const incident=str(row.reservation_id)+':'+str(row.category)
      const existing=data.complaint_reviews.some(review=>review.incident_key===incident&&['verified','reversed'].includes(str(review.status)))
      if(decision==='verified'&&existing)return fail('Bu olay daha önce doğrulandı.')
      const version=t.complaint_reviews.find(review=>review.category===row.category)?.rule_version_id
      if(!version)return fail('Şikâyet kural sürümü bulunamadı.')
      event.previous='pending';event.next=decision
      entry.review={id:event.id,ticket_id:id,business_id:row.business_id,incident_key:incident,category:row.category,status:decision,
        reviewed_at:date,reviewer_staff_id:actor.id,rule_version_id:version,reason,demo:true}
      if(decision==='verified')entry.trust={id:randomUUID(),business_id:row.business_id,complaint_review_id:event.id,
        event_kind:'deduction',delta:policy.drop,occurred_at:date,demo:true}
    }
    if(action==='propose-compensation'){
      const review=reviewAt(id,Infinity)
      const base=compensationBase(row)
      if(!policy||!base||review?.status!=='verified'||body.reservation!==row.reservation_id)return fail('Uygun standart rezervasyonu doğrulayın.')
      event.previous=prior?.coupon?str(prior.coupon.status):'none';event.next='pending'
      entry.coupon={id:prior?.coupon?.id??event.id,complaint_review_id:review.id,percent:policy.coupon,
        amount_kurus:Math.round(base*policy.coupon/100),status:'pending',proposed_by:actor.id,proposed_at:date,reason,demo:true}
    }
    if(action==='decide-compensation'){
      if(!entry.coupon||!['approved','rejected','changes'].includes(decision))return fail('Geçerli bir telafi kararı seçin.')
      event.previous='pending';event.next=decision
      entry.coupon={...entry.coupon,status:decision,approved_at:decision==='approved'?date:null,
        approved_by:decision==='approved'?actor.id:null,reason}
    }
    entry.events.push(event)
    journal.append(entry)
    rebuild()
    return {status:200,id}
  }
  function risk(actor:Staff):ServiceRisk|null{
    if(actor.role==='MARKETING')return null
    const context=select(actor,new URLSearchParams())
    if(!context)return null
    const rows=context.rows.map(row=>row.view),clock=context.range.end
    const active=rows.filter(row=>row.status!=='resolved'&&!row.first)
    const queue=active.flatMap(row=>{
      if(!row.due)return []
      const hours=(at(row.due)-clock)/3600000
      if(!(hours<=2))return []
      return [{id:row.id,code:row.code,priority:row.priority,hours,age:(clock-at(row.opened))/3600000,overdue:hours<=0}]
    }).sort((a,b)=>a.hours-b.hours)
    const measures=[{label:'0–2 saat',min:0,max:2},{label:'2–8 saat',min:2,max:8},{label:'8–24 saat',min:8,max:24},
      {label:'24+ saat',min:24,max:Infinity}]
    const distribution=measures.map(({label,min,max})=>({label,
      urgent:rows.filter(row=>row.priority==='urgent'&&row.replyHours!==null&&row.replyHours>=min&&row.replyHours<max).length,
      normal:rows.filter(row=>row.priority==='normal'&&row.replyHours!==null&&row.replyHours>=min&&row.replyHours<max).length}))
    const weekly=Array.from({length:8},(_,i)=>{
      const finish=clock-(7-i)*7*86400000,begin=finish-7*86400000
      return {label:new Date(begin).toISOString().slice(0,10),count:rows.filter(row=>at(row.opened)>=begin&&at(row.opened)<finish).length}
    })
    return {asOf:new Date(clock).toISOString(),version:'sla-clock-v1',total:rows.length,
      overdue:queue.filter(row=>row.overdue).length,approaching:queue.filter(row=>!row.overdue).length,
      unknown:active.filter(row=>!row.due).length,queue,distribution,weekly}
  }
  return {overview,list,detail,apply,risk,analysisRows:(actor:Staff,p:URLSearchParams)=>
    actor.role==='MARKETING'?[]:select(actor,p)?.rows.map(row=>row.view)??[],tables:()=>data}
}
