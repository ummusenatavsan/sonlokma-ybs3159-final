import { DAY,ms } from './seed-core.mjs'

const month=at=>new Date(ms(at)+3*3600000).toISOString().slice(0,7)
export function summarizeAnalytics(t,sales,students,volunteers) {
  const first=new Map(students.map(s=>[s.studentId,s.firstPaidAt]))
  const sale=new Map(sales.map(s=>[s.reservationId,s]))
  const touches=new Map(t.campaign_events.map(e=>[e.id,e]))
  const outcomes=Map.groupBy(t.campaign_attributions,a=>touches.get(a.touch_event_id).campaign_id)
  const completion=Map.groupBy(t.campaign_events,e=>e.campaign_id)
  const costs=Map.groupBy(t.campaign_costs,e=>e.campaign_id)
  const ratio=(a,b)=>b===0?null:a/b
  const marketing=t.campaigns.filter(c=>costs.has(c.id)).map(c=>{
    const events=completion.get(c.id)
    const attributed=(outcomes.get(c.id)??[]).map(a=>sale.get(a.reservation_id))
    const reached=new Set(events.filter(e=>e.kind==='reached').map(e=>e.student_id))
    const converted=new Set(attributed.map(r=>r.studentId))
    const acquired=new Set(attributed.filter(r=>first.get(r.studentId)===r.deliveredAt).map(r=>r.studentId))
    const gross=attributed.reduce((sum,r)=>sum+r.grossKurus,0)
    const expense=costs.get(c.id).reduce((sum,r)=>sum+r.amount_kurus,0)
    return { campaignId:c.id,name:c.name,synthetic:true,attributedDeliveries:attributed.length,
      reached:reached.size,converted:converted.size,newStudents:acquired.size,costKurus:expense,
      attributedGrossKurus:gross,conversionRate:ratio(converted.size,reached.size),demoRoas:ratio(gross,expense),
      demoCpaKurus:ratio(expense,acquired.size),incrementalRoi:null }
  })
  const saleMonths=Map.groupBy(sales,s=>s.studentId)
  function cohort(records,firstKey,idKey,monthsFor){
    const out={}
    for(const participant of records.filter(x=>x[firstKey])){
      const key=month(participant[firstKey])
      const entry=out[key]??={size:0,returns:{}}
      entry.size++
      for(const current of new Set(monthsFor(participant[idKey]))){
        entry.returns[current]=(entry.returns[current]??0)+1
      }
    }
    return out
  }
  const contributions=new Map(t.suspended_contributions.map(c=>[c.id,c.volunteer_id]))
  const payMonths=Map.groupBy(t.contribution_payment_records,p=>contributions.get(p.contribution_id))
  const commitments=new Map(t.support_sla_commitments.map(s=>[s.ticket_id,s]))
  const replies=Map.groupBy(t.support_messages.filter(m=>m.is_public&&m.actor_kind==='staff'),m=>m.ticket_id)
  const support=t.support_tickets.filter(r=>commitments.has(r.id)).map(r=>{
    const reply=replies.get(r.id)?.map(x=>x.occurred_at).sort()?.[0]
    const due=commitments.get(r.id).first_reply_due_at
    return { ticketId:r.id,priority:r.priority,replyHours:reply?(ms(reply)-ms(r.opened_at))/(DAY/24):null,
      atOrBeforeDue:reply?ms(reply)<=ms(due):null }
  })
  return {marketing,support,
    studentCohorts:cohort(students,'firstPaidAt','studentId',id=>(saleMonths.get(id)??[]).map(r=>month(r.deliveredAt))),
    volunteerCohorts:cohort(volunteers,'firstPaidAt','volunteerId',id=>(payMonths.get(id)??[]).map(r=>month(r.occurred_at))),
  }
}

