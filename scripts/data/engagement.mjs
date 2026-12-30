import { alignAudienceTiming } from './audience-timing.mjs'
import { HOUR,DAY,id,iso,ms } from './seed-core.mjs'

export function createEngagement(ctx,scenario,sources){
  const {add,rows,pick,rand,params,cutoff,start}=ctx
  const {generated,staff,students}=scenario
  const finalBookings=generated.filter(x=>x.terminal!==null)
  const names=['Kampüse İlk Lokma','Sınav Haftası Lokmaları','Birlikte Daha Az İsraf','SonLokma’ya Yeniden','Arkadaşına Bir Lokma','Kampüs Dayanışma Buluşması']
  const eventBudget=params.targetCampaignEventCount-rows('campaign_events').length
  const count=params.targetCampaignCount-rows('campaigns').length
  if(count<1||eventBudget<count*8) throw Error('Kampanya hedefi çok küçük')
  const used=new Set()
  const firstPaid=new Map()
  for(const row of generated.filter(r=>r.kind==='standard'&&r.delivered)){
    const previous=firstPaid.get(row.student.id)
    if(previous===undefined||row.delivered<previous)firstPaid.set(row.student.id,row.delivered)
  }
  for(let i=0;i<count;i++){
    const key='G-CAM-'+i
    const channel=i%2?'e-posta':'uygulama'
    const begins=start+(35+Math.floor((cutoff-start-70*DAY)/DAY*i/count))*DAY
    const ends=Math.min(cutoff,begins+62*DAY)
    const campaign=add('campaigns',key,{name:names[i%names.length]+(i>=names.length?' '+i:''),channel,
      starts_at:iso(begins),ends_at:iso(ends),budget_kurus:100000+i*16000,status:'synthetic_complete',
    })
    add('campaign_costs',key,{campaign_id:campaign.id,occurred_at:iso(begins+DAY),
      amount_kurus:64000+i*11000,mode:'synthetic',cost_kind:'advertising',evidence_ref:'synthetic:'+key+':cost',
    })
    const promo=add('promotion_codes',key,{campaign_id:campaign.id,code:'DEMO-LOKMA-'+(i+1),
      starts_at:iso(begins),ends_at:iso(ends),percent:10,
    })
    let remaining=Math.floor(eventBudget/count)+(i<eventBudget%count?1:0)
    const touched=new Set()
    const converts=generated.filter(r=>r.kind==='standard'&&r.delivered&&r.booked>=begins+DAY&&
      r.delivered<=ends&&r.student.grants[channel]&&!used.has(r.r.id))
    if(i===0) converts.sort((a,b)=>Number(b.delivered===firstPaid.get(b.student.id))-
      Number(a.delivered===firstPaid.get(a.student.id))||a.delivered-b.delivered)
    const audience=students.filter(s=>s.grants[channel]&&s.joined+2*HOUR<ends)
    function event(keySuffix,student,kind,at){
      remaining--
      return add('campaign_events',key+':'+keySuffix,{
        campaign_id:campaign.id,student_id:student.id,kind,occurred_at:iso(at),mode:'synthetic',
        evidence_ref:'synthetic:'+key+':'+keySuffix,
      })
    }
    for(const [j,r] of converts.slice(0,Math.min(28,Math.floor(remaining/7))).entries()){
      if(touched.has(r.student.id))continue
      touched.add(r.student.id)
      used.add(r.r.id)
      const at=r.booked-45*60000
      add('campaign_audiences',key+':'+r.student.id,{campaign_id:campaign.id,student_id:r.student.id,
        consent_event_id:r.student.grants[channel],selected_at:iso(at-60000),
      })
      if(channel!=='e-posta')event(j+':impression',r.student,'impression',at)
      if(channel==='e-posta'){
        event(j+':sent',r.student,'sent',at+60000)
        event(j+':opened',r.student,'opened',at+2*60000)
      }
      event(j+':reach',r.student,'reached',at+3*60000)
      const click=event(j+':click',r.student,'clicked',at+4*60000)
      add('campaign_attributions',r.r.id,{reservation_id:r.r.id,touch_event_id:click.id,
        consent_event_id:r.student.grants[channel],rule_version_id:id('rule_versions','attribution'),attributed_at:iso(r.delivered),
      })
      if(j%3===0){
        const before=r.item.unit_price_kurus
        r.item.unit_price_kurus=Math.round(before*.9)
        const discount=(before-r.item.unit_price_kurus)*r.item.ordered_quantity
        const payment=rows('payment_records').find(p=>p.reservation_id===r.r.id)
        payment.amount_kurus-=discount
        add('promotion_redemptions',r.r.id,{promotion_id:promo.id,reservation_id:r.r.id,
          used_at:r.r.booked_at,discount_kurus:discount,
        })
      }
    }
    let index=0
    while(remaining>0){
      const student=pick(audience)
      const at=Math.max(begins+HOUR,student.joined+HOUR)
      if(!touched.has(student.id)){
        touched.add(student.id)
        add('campaign_audiences',key+':'+student.id,{campaign_id:campaign.id,student_id:student.id,
          consent_event_id:student.grants[channel],selected_at:iso(at-60000),
        })
      }
      const stages=channel==='e-posta'?['sent','opened','reached','clicked']:['impression','reached','clicked']
      const take=Math.min(remaining,stages.length,index%5===0?1:stages.length)
      for(let stage=0;stage<take;stage++)event('additional:'+index+':'+stage,student,stages[stage],at+stage*60000)
      index++
    }
  }
  const trust=new Map(sources.main.catalog.businesses.map(b=>[id('businesses',b.id),{score:b.trustScorePercent,badge:b.badgeId,rating:b.mapRatingCatalog}]))
  const preservedBadgeBusiness=sources.main.catalog.businesses.find(b=>b.badgeId==='sifir-atik-elcisi')
  const preservedBusinessId=id('businesses',preservedBadgeBusiness.id)
  const reviewedIncidents=new Set()
  const matrix=[['missing_item',-3,30],['late_pickup',-2,20],['package_canceled',-5,50],['freshness',-4,40]]
  const maxTickets=params.targetSupportTicketCount-rows('support_tickets').length
  const ordered=finalBookings.filter(r=>r.terminal+2*DAY<cutoff).sort((a,b)=>b.terminal-a.terminal)
  for(let i=0;i<maxTickets;i++){
    const volunteerTicket=i%19===0
    const [category,delta,percent]=matrix[Math.floor(i/4)%matrix.length]
    const matching=ordered.filter(r=>r.r.business_id!==preservedBusinessId&&
      !reviewedIncidents.has(r.r.id+':'+category)&&(category==='package_canceled'?r.state==='canceled':
      r.state==='delivered'&&(category!=='late_pickup'||r.delivered>ms(rows('pickup_windows').find(w=>w.id===r.r.pickup_window_id).ends_at))))
    const complaintCandidate=i%4===1&&!volunteerTicket&&matching.length>0
    const pool=complaintCandidate?matching:ordered
    const r=pool[(i*7)%pool.length]
    const key='G-TICKET-'+i
    const opened=r.terminal+HOUR
    const priority=i%4===0?'urgent':'normal'
    const solved=i%5!==0
    const replied=i%10!==0
    const reply=opened+(priority==='urgent'?(i%3===0?4:1):(i%3===0?30:7))*HOUR
    const closed=opened+40*HOUR
    const operator=pick(staff.SUPPORT)
    const c=complaintCandidate&&trust.get(r.r.business_id).score>10
    const t=add('support_tickets',key,{
      student_id:volunteerTicket?null:r.student.id,volunteer_id:volunteerTicket?pick(scenario.volunteers).id:null,
      reservation_id:volunteerTicket?null:r.r.id,business_id:volunteerTicket?null:r.r.business_id,
      category:volunteerTicket?'contribution_info':c?category:'reservation_question',priority,opened_at:iso(opened),
      current_status:solved?'resolved':replied?'in_progress':'open',
    })
    add('support_assignments',key,{ticket_id:t.id,staff_id:operator,assigned_at:iso(opened)})
    add('support_sla_commitments',key,{ticket_id:t.id,policy_id:id('support_sla_policies',priority),
      first_reply_due_at:iso(opened+(priority==='urgent'?2:24)*HOUR),
    })
    add('support_status_events',key+':open',{ticket_id:t.id,status:'open',occurred_at:iso(opened)})
    if(replied){
      add('support_messages',key+':reply',{ticket_id:t.id,staff_id:operator,actor_kind:'staff',is_public:true,
        message:'Demo destek yanıtı. İşlem kaydı incelendi.',occurred_at:iso(reply),
      })
      add('support_status_events',key+':progress',{ticket_id:t.id,status:'in_progress',occurred_at:iso(reply),staff_id:operator})
    }
    if(solved){
      add('support_status_events',key+':solution',{ticket_id:t.id,status:'resolved',occurred_at:iso(closed),staff_id:operator})
      if(i%2===0)add('satisfaction_responses',key,{ticket_id:t.id,score:2+rand(4),received_at:iso(closed+HOUR)})
    }
    if(c&&solved){
      const business=trust.get(r.r.business_id)
      const incident=r.r.id+':'+category
      reviewedIncidents.add(incident)
      const review=add('complaint_reviews',key,{ticket_id:t.id,business_id:r.r.business_id,incident_key:incident,
        category,status:'verified',reviewed_at:iso(closed),reviewer_staff_id:staff.ADMIN[0],rule_version_id:id('rule_versions','complaint-matrix'),
      })
      add('business_trust_events',key,{business_id:r.r.business_id,complaint_review_id:review.id,event_kind:'deduction',delta,occurred_at:iso(closed)})
      add('compensation_coupons',key,{complaint_review_id:review.id,percent,status:'approved',approved_by:staff.ADMIN[0],approved_at:iso(closed)})
    }
  }
  for(const [businessId,b] of trust){
    const events=rows('business_trust_events').filter(e=>e.business_id===businessId).sort((a,b)=>ms(a.occurred_at)-ms(b.occurred_at)||a.id.localeCompare(b.id))
    for(const event of events){
      b.score+=Number(event.delta)
      const level=b.score>=97&&b.rating>=4.7?'sifir-atik-elcisi':b.score>=94?'guvenilir-esnaf':'ogrenci-dostu'
      if(level!==b.badge){
        add('business_badge_history',event.id,{business_id:businessId,badge_code:level,effective_at:event.occurred_at,
          recorded_at:event.occurred_at,rule_version_id:id('rule_versions','complaint-matrix'),origin:'synthetic_event',
        },'derived',{trustEventId:event.id})
        b.badge=level
      }
    }
  }
  const target=params.targetInteractionCount-rows('customer_interactions').length
  for(let i=0;i<target;i++){
    const r=generated[(i*13)%generated.length]
    add('customer_interactions','G-TOUCH-'+i,{student_id:r.student.id,business_id:r.r.business_id,
      channel:pick(['uygulama','destek','web']),interaction_type:pick(['paket sorusu','uygulama etkileşimi','teslim bilgisi']),
      occurred_at:iso(Math.min(cutoff,r.booked+15*60000)),
    })
  }
  alignAudienceTiming(ctx.tables)
  return trust
}

