
import { createHash } from 'node:crypto'
import type { Staff } from './demoStaff.ts'

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
type Command={rpc:string;input:object}|{status:number;error:string}
const forbidden:Command={status:403,error:'Bu işlemi yapmaya yetkiniz yok.'}
const invalid:Command={status:400,error:'İşlem bilgilerini kontrol edin.'}
const unsupported:Command={status:503,error:'Bu işlem bağlantılı modda henüz etkin değil.'}

export function connectedOperation(path:string,actor:Staff,body:unknown):Command|undefined {
  const campaign=/^marketing\/campaigns(?:\/([a-f0-9-]+)\/(edit|submit|approve|reject|request-changes|archive|schedule))?$/.exec(path)
  const target=/^(students|support\/tickets|reservations|suspended\/packages)\/([a-f0-9-]+)\/([a-z-]+)$/.exec(path)
  if(!target&&!campaign)return
  if(!body||typeof body!=='object'||Array.isArray(body))return invalid
  const b=body as Record<string,unknown>
  const reason=typeof b.reason==='string'?b.reason.trim():''
  const decision=typeof b.decision==='string'?b.decision:''
  const version=typeof b.version==='number'&&Number.isSafeInteger(b.version)&&b.version>=0?b.version:null
  if(campaign){
    const id=campaign[1]??b.id
    const action=campaign[2]??'create'
    if(actor.role==='SUPPORT'||(['approve','reject','request-changes','archive'].includes(action)&&actor.role!=='ADMIN'))return forbidden
    if(typeof id!=='string'||!uuid.test(id)||action!=='create'&&version===null)return invalid
    if(action==='schedule')return unsupported
    return {rpc:'campaign_operation',input:{p_id:id,p_action:action,p_version:version,
      p_payload:{reason,plan:b.plan,submit:b.submit===true}}}
  }
  const [,area,id,action]=target!
  if(!uuid.test(id))return invalid
  if(area!=='support/tickets'&&actor.role!=='ADMIN'||actor.role==='MARKETING')return forbidden
  const supplied=typeof b.requestId==='string'&&uuid.test(b.requestId)?b.requestId:null
  const message=typeof b.message==='string'?b.message.trim():''
  // Stable for older clients retrying a request with the same visible form values.
  const digest=createHash('sha256').update(JSON.stringify([actor.id,path,version,reason,decision,message,b.status])).digest('hex')
  const request=supplied??[digest.slice(0,8),digest.slice(8,12),'4'+digest.slice(13,16),'8'+digest.slice(17,20),digest.slice(20,32)].join('-')
  if(area==='students'&&action==='change'){
    if(b.action!=='archive')return unsupported
    return {rpc:'archive_student',input:{p_student:id,p_reason:reason||'CRM öğrenci arşivleme'}}
  }
  if(area==='reservations'&&action==='change'){
    if(b.status!=='canceled')return unsupported
    return reason.length>=3&&reason.length<=240?{rpc:'cancel_reservation',input:{p_reservation:id,p_request:request,p_reason:reason}}:invalid
  }
  if(area==='suspended/packages'&&action==='publish'){
    if(!supplied||typeof b.pickupWindow!=='string'||!uuid.test(b.pickupWindow)||b.foodSafe!==true||b.available!==true)return invalid
    return {rpc:'publish_suspended',input:{p_unit:id,p_window:b.pickupWindow,p_request:request,p_reason:reason,p_food_safe:true,p_available:true}}
  }
  if(area!=='support/tickets')return unsupported
  if(action==='respond')return message&&message.length<=4000?{rpc:'support_reply',
    input:{p_ticket:id,p_request:request,p_message:message}}:invalid
  if(action==='assign')return actor.role!=='ADMIN'?forbidden:!uuid.test(decision)?invalid:
    {rpc:'assign_support',input:{p_ticket:id,p_staff:decision,p_request:request,p_reason:reason}}
  const services:Record<string,string>={transition:'transition','review-complaint':'review',
    'propose-compensation':'propose','decide-compensation':'decide'}
  if(!Object.hasOwn(services,action))return unsupported
  if(['review-complaint','decide-compensation'].includes(action)&&actor.role!=='ADMIN')return forbidden
  return {rpc:'support_operation',input:{p_ticket:id,p_request:request,p_action:services[action],p_decision:decision||null,p_reason:reason}}
}
