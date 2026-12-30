import { createRfm,dayDistance,group,timestamp } from './rfm.ts'
import { demoAnalysisAsOf,localDay,readOverviewRange } from './overviewDates.ts'
import { segments,type Analytics,type Cell,type Cohort,type Segment } from '../src/domain/analytics.ts'
import type { Staff,Tables } from './demoStaff.ts'

const day=86400000
const ratio=(n:number,d:number)=>d?n/d:null
const median=(values:number[])=>{
  const x=[...values].sort((a,b)=>a-b)
  return x.length?(x[Math.floor((x.length-1)/2)]+x[Math.ceil((x.length-1)/2)])/2:null
}
const month=(date:number)=>localDay(date).slice(0,7)
const monthStart=(value:string)=>Date.parse(value+'-01T00:00:00+03:00')
function nextMonth(value:string){
  const [year,m]=value.split('-').map(Number)
  return new Date(Date.UTC(year,m,1)).toISOString().slice(0,7)
}
const labelFor=(value:string)=>Object.hasOwn(segments,value)?segments[value as Segment]:value
export function createAnalytics(t:Tables,rfm=createRfm(t),asOf=demoAnalysisAsOf,attributed=(_id:string,_end:number)=>false as boolean){
  const verification=group(t.student_verification_events,'student_id'),issues=group(t.support_tickets,'student_id')
  const reserved=group(t.reservations,'student_id'), reservationEvents=group(t.reservation_status_events,'reservation_id')
  const businessNames=new Map(t.businesses.map(row=>[String(row.id),String(row.name)]))
  const categories=[...new Set(t.packages.map(row=>String(row.category)))].sort()
  const channels=[...new Set(t.students.map(row=>String(row.acquisition_channel??'')).filter(Boolean))].sort()
  function read(actor:Staff,p:URLSearchParams):Analytics|null{
    if(actor.role==='SUPPORT')return null
    const admin=actor.role==='ADMIN'
    const range=readOverviewRange(p,asOf)?.range
    if(!range)return null
    const cutoff=p.get('cut')
    const cutoffDay=cutoff?Date.parse(cutoff+'T00:00:00+03:00'):NaN
    if(cutoff&&(!/^20\d{2}-\d{2}-\d{2}$/.test(cutoff)||!Number.isFinite(cutoffDay)||localDay(cutoffDay)!==cutoff||cutoffDay>Date.parse(asOf)))return null
    const end=cutoff?Math.min(range.end,cutoffDay+day):range.end
    if(end<=range.start)return null
    const people=[...rfm.profiles.values()].filter(row=>timestamp(row.created_at)<end)
    const pool=people.map(row=>{
      const id=String(row.id),history=rfm.history(id,end)
      return {row,id,history,first:history[0],score:rfm.score(id,range.start,end)}
    })
    const active=pool.flatMap(row=>row.score?[{...row,score:row.score}]:[])
    const filter=p.get('segment')
    if(filter&&!Object.hasOwn(segments,filter))return null
    const m=p.get('m')
    if(m&&(!admin||!/^\d$/.test(m)||+m<1||+m>5))return null
    const selected=active.filter(row=>(!filter||row.score.segment===filter)&&(!m||String(row.score.m)===m))
    const safe=(count:number)=>!admin&&count>0&&count<5?null:count
    const matrix:Cell[]=[]
    for(let r=5;r>=1;r--)for(let f=1;f<=5;f++)matrix.push({r,f,count:safe(selected.filter(row=>row.score.r===r&&row.score.f===f).length)})
    const cube:Cell[]=admin?Array.from({length:125},(_,index)=>{
      const r=1+Math.floor(index/25),f=1+Math.floor(index/5)%5,m=1+index%5
      return {r,f,m,count:selected.filter(row=>row.score.code===''+r+f+m).length,segment:active.find(row=>row.score.r===r&&row.score.f===f)?.score.segment}
    }):[]
    const groups=Object.keys(segments).map(id=>{
      const own=active.filter(row=>row.score.segment===id),count=safe(own.length)
      const category=categories.map(key=>({key,count:own.filter(row=>row.first.category===key).length})).sort((a,b)=>b.count-a.count)[0]
      return {id:id as Segment,count,days:count?median(own.map(row=>row.score.days)):null,frequency:count?median(own.map(row=>row.score.frequency)):null,
        ...(admin?{money:median(own.map(row=>row.score.money))}:{}),repeat:count?ratio(own.filter(row=>row.score.frequency>=2).length,own.length):null,
        category:count&&category?.count&&(admin||category.count>=5)?category.key:'—',passive:count?ratio(own.filter(row=>row.score.days>=60).length,own.length):null}
    })
    const initialCategory=p.get('category'),channel=p.get('channel'),initialBusiness=p.get('business'),initialMonth=p.get('month'),
      proof=p.get('proof'),verified=p.get('verified')
    if((initialCategory&&!categories.includes(initialCategory))||(channel&&!channels.includes(channel))||
      (initialBusiness&&!businessNames.has(initialBusiness))||(initialMonth&&!/^20\d{2}-(0[1-9]|1[0-2])$/.test(initialMonth))||
      (proof&&!['yes','no'].includes(proof))||(verified&&!['yes','unknown'].includes(verified)))return null
    const cohortBase=pool.filter(row=>{
      if(!row.first||row.first.date<range.start)return false
      const evidence=(verification.get(row.id)??[]).filter(event=>timestamp(event.occurred_at)<=row.first.date)
        .sort((a,b)=>timestamp(b.occurred_at)-timestamp(a.occurred_at))[0]
      return (!initialMonth||month(row.first.date)===initialMonth)&&(!initialCategory||row.first.category===initialCategory)&&
        (!channel||row.row.acquisition_channel===channel)&&(!initialBusiness||row.first.business===initialBusiness)&&
        (!proof||(attributed(row.first.id,end)===(proof==='yes')))&&(!verified||((evidence?.status==='verified')===(verified==='yes')))
    })
    const cohorts:Cohort[]=[]
    const observedMonth=month(end-1)
    for(const first of [...new Set(cohortBase.map(row=>month(row.first.date)))].sort()){
      const own=cohortBase.filter(row=>month(row.first.date)===first)
      if(!admin&&own.length<5)continue
      let position=first
      const cells:Cohort['cells']=[]
      const duration=(Number(observedMonth.slice(0,4))-Number(first.slice(0,4)))*12+Number(observedMonth.slice(5))-Number(first.slice(5))+1
      for(let i=0;i<Math.min(36,Math.max(duration,12));i++){
        const count=position>observedMonth?null:safe(own.filter(row=>row.history.some(order=>month(order.date)===position)).length)
        cells.push({month:position,count,observed:position<=observedMonth,
          partial:position<=observedMonth&&(end<monthStart(nextMonth(position))||range.start>monthStart(position))})
        position=nextMonth(position)
      }
      cohorts.push({month:first,size:own.length,cells})
    }
    const span=Math.min(90,Math.floor((end-range.start)/(2*day)))
    const before=end-span*day
    const flow=new Map<string,number>()
    if(span>0)for(const row of pool){
      const prior=rfm.score(row.id,before-span*day,before),current=rfm.score(row.id,before,end)
      if(!prior&&!current)continue
      const key=(prior?.segment??'Yeni giriş')+'|'+(current?.segment??'Kapsam dışı')
      flow.set(key,(flow.get(key)??0)+1)
    }
    const flows=[...flow].filter(([,count])=>admin||count>=5).map(([key,count])=>{
      const [from,to]=key.split('|');return {from:labelFor(from),to:labelFor(to),count}
    })
    const mature=cohortBase.filter(row=>row.first.date+60*day<end)
    const diagnostic:Analytics['diagnostic']=[]
    const compare=(group:string,label:string,rows:typeof cohortBase,fixed=true)=>{
      if(!rows.length||(!admin&&rows.length<5))return
      const repeat=rows.filter(row=>fixed?row.history.some(order=>order.date>=row.first.date+14*day&&order.date<row.first.date+60*day):row.history.length>1).length
      const passive=rows.filter(row=>dayDistance(row.history.at(-1)!.date,end)>=60).length
      diagnostic.push({group,label,sample:rows.length,repeat,passive})
    }
    for(const category of categories)compare('İlk paket kategorisi',category,mature.filter(row=>row.first.category===category))
    for(const [id,name] of businessNames)compare('İlk işletme',name,mature.filter(row=>row.first.business===id))
    const problem=(row:typeof mature[number])=>(issues.get(row.id)??[]).some(ticket=>{
      const opened=timestamp(ticket.opened_at);return opened>=row.first.date&&opened<row.first.date+14*day
    })||(reserved.get(row.id)??[]).some(booking=>(reservationEvents.get(booking.id)??[]).some(event=>
      ['canceled','no_show'].includes(String(event.status))&&timestamp(event.occurred_at)>=row.first.date&&timestamp(event.occurred_at)<row.first.date+14*day))
    if(admin)for(const exposed of [true,false])compare('İlk 14 gün hizmet sinyali',exposed?'Sinyal var':'Gözlenen sinyal yok',mature.filter(row=>problem(row)===exposed))
    for(const exposed of [true,false])compare('İlk teslim kampanya atfı',exposed?'Kanıtlı atıf':'Kanıtlı atıf yok',mature.filter(row=>attributed(row.first.id,row.first.date+14*day)===exposed))
    const repeatDelays=mature.filter(row=>row.history[1]&&row.history[1].date<row.first.date+60*day)
      .map(row=>Math.floor((row.history[1].date-row.first.date)/day))
    return {from:range.from,to:localDay(end-1),asOf:new Date(end).toISOString(),admin,scope:safe(selected.length)??0,
      metrics:[{label:'Puanlanan öğrenci',value:safe(selected.length)},{label:'Yüksek değerli müşteri',value:admin?selected.filter(row=>row.score.f>=4&&row.score.m>=4).length:null},
        {label:'Risk altındaki müşteri',value:safe(selected.filter(row=>row.score.segment==='risk').length)},
        {label:admin?'Medyan RFM puanı':'Medyan son işlem günü',value:admin?median(selected.map(row=>row.score.score)):safe(selected.length)?median(selected.map(row=>row.score.days)):null},
        {label:'Ücretli teslim geçmişi yok',value:pool.filter(row=>!row.first).length},{label:'Dönemde tekrar alan',value:safe(selected.filter(row=>row.score.frequency>=2).length)}],
      cells:matrix,cube,segments:groups,cohorts,flows,comparison:{before:localDay(before-1),after:localDay(end-1)},diagnostic,
      secondMedian:admin||repeatDelays.length>=5?median(repeatDelays):null,
      frequency:[1,2,3,4,5].flatMap(i=>{const count=safe(selected.filter(row=>Math.min(5,row.score.frequency)===i).length);return count===null?[]:[{label:i===5?'5+':String(i),count}]}),
      options:{categories,channels,businesses:[...businessNames].map(([id,name])=>({id,name}))}}
  }
  function members(actor:Staff,p:URLSearchParams){
    if(actor.role!=='ADMIN')return null
    const range=readOverviewRange(p,asOf)?.range, view=read(actor,p)
    const r=Number(p.get('r')),f=Number(p.get('f')),m=Number(p.get('m'))
    if(!range||!view||![r,f].every(x=>Number.isInteger(x)&&x>=1&&x<=5))return null
    const end=Date.parse(view.asOf),filter=p.get('segment')
    const matched=[...rfm.profiles.values()].flatMap(row=>{
      const id=String(row.id),value=rfm.score(id,range.start,end)
      return value&&value.r===r&&value.f===f&&(!m||m===value.m)&&(!filter||filter===value.segment)?
        [{id,name:String(row.display_name),code:value.code,segment:value.segment}]:[]
    }).sort((a,b)=>a.name.localeCompare(b.name,'tr'))
    const page=Number(p.get('page')??1),size=8
    if(!Number.isSafeInteger(page)||page<1)return null
    return {total:matched.length,rows:matched.slice((page-1)*size,page*size),page,size}
  }
  return Object.assign(read,{members})
}
