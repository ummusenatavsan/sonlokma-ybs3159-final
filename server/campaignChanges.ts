import { resolve } from 'node:path'
import { channels,goals,campaignTypes,noRules,type Plan,type DraftEvent,type AudienceRules } from '../src/domain/marketing.ts'
import { badges,lifeLabels } from '../src/domain/students.ts'
import { demoDirectory,type Staff,type Tables } from './demoStaff.ts'
import { demoJournal } from './demoJournal.ts'
import { demoAnalysisAsOf,localDay } from './overviewDates.ts'
import { segments } from '../src/domain/analytics.ts'

export const dayValid=(s:string)=>/^20\d{2}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
const isChoice=(value:string,choices:readonly string[])=>value===''||choices.includes(value)
export function readRules(body:unknown,categories:string[]):AudienceRules|null{
  if(!body||typeof body!=='object')return null
  const input=body as Record<string,unknown>
  const rules={...noRules}
  for(const key of Object.keys(rules) as (keyof AudienceRules)[]){
    const value=input[key]??''
    if(typeof value!=='string')return null
    rules[key]=value
  }
  if(rules.rfm&&!Object.hasOwn(segments,rules.rfm))return null
  if(rules.union){
    const parts=rules.union.split(',')
    if(parts.length>5||parts.some(value=>!['never','risk','passive','recent'].includes(value)&&
      !(value.startsWith('rfm:')&&Object.hasOwn(segments,value.slice(4)))))return null
  }
  const days=(value:string)=>value===''||(/^\d{1,3}$/.test(value)&&Number(value)<=366)
  if(!isChoice(rules.badge,badges.map(row=>row.id))||!isChoice(rules.life,Object.keys(lifeLabels))||
    !isChoice(rules.frequency,['1','2','3','5'])||!isChoice(rules.category,categories)||
    !isChoice(rules.paid,['yes','no'])||!isChoice(rules.repeat,['yes','no'])||!days(rules.minDays)||!days(rules.maxDays)||
    (rules.minDays!==''&&rules.maxDays!==''&&Number(rules.minDays)>Number(rules.maxDays)))return null
  return rules
}
type Draft={id:string;owner:string;version:number;plan:Plan;state:DraftEvent['state'];history:DraftEvent[]}
export function createCampaignChanges(root:string,t:Tables,now:()=>number,asOf=demoAnalysisAsOf,staffLabels=new Map<string,Staff>()){
  const firstDay=localDay(Date.parse(asOf))
  const journal=demoJournal<Draft>(resolve(demoDirectory(root),'campaign-changes.json'),row=>row.id)
  const legacyLabels=new Map(t.staff_profiles.map(row=>[String(row.display_name),staffLabels.get(String(row.id))?.name]))
  const currentLabels=new Set([...staffLabels.values()].map(row=>row.name))
  const display=(draft:Draft):Draft=>({...draft,history:draft.history.map(event=>({...event,
    actor:legacyLabels.get(event.actor)??(currentLabels.has(event.actor)?event.actor:'Personel')}))})
  const categories=[...new Set(t.packages.map(row=>String(row.category)))]
  const text=(v:unknown)=>typeof v==='string'?v.trim():''
  function parse(body:unknown):Plan|null{
    if(!body||typeof body!=='object')return null
    const row=body as Record<string,unknown>
    const rules=readRules(row.rules,categories)
    const plan={name:text(row.name),goal:text(row.goal),type:text(row.type),channel:text(row.channel),from:text(row.from),
      to:text(row.to),budget:text(row.budget),message:text(row.message),promotion:text(row.promotion),rules:rules??noRules}
    if(!rules||plan.name.length<3||plan.name.length>90||!goals.includes(plan.goal as typeof goals[number])||
      !campaignTypes.includes(plan.type as typeof campaignTypes[number])||!channels.includes(plan.channel as typeof channels[number])||
      !dayValid(plan.from)||!dayValid(plan.to)||plan.from>plan.to||plan.from<firstDay||
      Date.parse(plan.to)-Date.parse(plan.from)>180*86400000||!/^\d{1,7}(?:\.\d{1,2})?$/.test(plan.budget)||
      plan.message.length<5||plan.message.length>700)return null
    if(plan.promotion&&!t.promotion_codes.some(row=>row.id===plan.promotion&&Date.parse(String(row.starts_at))<=Date.parse(plan.from+'T00:00:00+03:00')&&
      Date.parse(String(row.ends_at))>=Date.parse(plan.to+'T23:59:59+03:00')))return null
    return plan
  }
  function visible(staff:Staff,draft:Draft){return staff.role==='ADMIN'||(staff.role==='MARKETING'&&draft.owner===staff.id)}
  function actions(staff:Staff,draft:Draft){
    if(!visible(staff,draft))return []
    if(draft.state==='draft'||draft.state==='changes')return ['edit','submit','archive']
    if(staff.role==='ADMIN'&&draft.state==='pending')return ['approve','reject','request-changes']
    if(staff.role==='ADMIN'&&draft.state==='approved')return ['schedule']
    return []
  }
  function apply(staff:Staff,action:string,id:string,body:unknown,eligible:(plan:Plan)=>number){
    if(staff.role==='SUPPORT')return {status:403,error:'Kampanya yetkisi gerekli.'}
    const row=body&&typeof body==='object'?body as Record<string,unknown>:{}
    const prior=journal.get(id)
    const reason=text(row.reason)
    const plan=action==='create'||action==='edit'?parse(row.plan):prior?.plan
    if(action==='create'){
      if(prior)return visible(staff,prior)&&prior.owner===staff.id&&plan&&JSON.stringify(plan)===JSON.stringify({...prior.plan,rules:{...noRules,...prior.plan.rules}})
        ?{status:200,id}:{status:409,error:'İstek anahtarı daha önce kullanıldı.'}
      if(!plan)return {status:400,error:'Kampanya adı, kanal, tarih, bütçe ve izin filtrelerini kontrol edin.'}
      if(row.submit===true&&!eligible(plan))return {status:400,error:'Onay için seçili kanalda izinli hedef kitle gerekli.'}
      const date=new Date(now()).toISOString()
      const history:DraftEvent[]=[{state:'draft',previous:null,actor:staff.name,date,reason:'Taslak oluşturuldu.'}]
      if(row.submit===true)history.push({state:'pending',previous:'draft',actor:staff.name,date,reason:'Yönetici incelemesine gönderildi.'})
      journal.append({id,owner:staff.id,version:1,state:history.at(-1)!.state,plan,history})
      return {status:201,id}
    }
    if(!prior||!visible(staff,prior))return {status:404,error:'Kampanya bulunamadı.'}
    if(!actions(staff,prior).includes(action))return {status:403,error:'Bu eylem kampanyanın rolüne veya durumuna uygun değil.'}
    if(row.version!==prior.version)return {status:409,error:'Kampanya değişti. Güncel sürümü açın.'}
    if(!plan)return {status:400,error:'Plan alanlarını kontrol edin.'}
    if(action==='submit'&&!eligible(plan))return {status:400,error:'Onay için seçili kanalda izinli hedef kitle gerekli.'}
    if(['approve','reject','request-changes','schedule','archive'].includes(action)&&(reason.length<5||reason.length>240))
      return {status:400,error:'5–240 karakter arası gerekçe gerekli.'}
    if(action==='approve'&&!eligible(plan))return {status:400,error:'Seçili kanalda uygun hedef kitle yok.'}
    const next:Record<string,Draft['state']>={edit:prior.state,submit:'pending',approve:'approved',reject:'rejected','request-changes':'changes',schedule:'scheduled',archive:'archived'}
    const state=next[action]
    journal.append({...prior,plan,state,version:prior.version+1,history:[...prior.history,
      {state,previous:prior.state,actor:staff.name,date:new Date(now()).toISOString(),reason:reason|| (action==='edit'?'Taslak düzenlendi.':'Yönetici incelemesine gönderildi.')}]})
    return {status:200,id}
  }
  return {get:(id:string)=>{const draft=journal.get(id);return draft&&display(draft)},
    values:()=>journal.values().map(display),visible,actions,apply}
}
