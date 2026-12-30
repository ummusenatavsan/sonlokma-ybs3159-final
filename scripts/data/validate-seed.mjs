import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { badge,DAY,hash,ms,read,readSources } from './seed-core.mjs'

export function validate(bundle){
  const {tables:t,provenance:p,metadata:m,derived}=bundle
  const complete=ms(m.parameters.analysisAsOf)
  const src=readSources()
  const checks=[]
  function check(message,condition){assert.ok(condition,message);checks.push(message)}
  const indexes=Object.fromEntries(Object.entries(t).map(([name,rows])=>[name,new Map(rows.map(r=>[r.id,r]))]))
  const get=(name,id)=>indexes[name]?.get(id)
  const generated=row=>p[row.id]?.origin==='generated'
  const by=(rows,key)=>Map.groupBy(rows??[],r=>r[key])
  const items=by(t.reservation_items,'reservation_id')
  const events=by(t.reservation_status_events,'reservation_id')
  const allocations=by(t.suspended_package_allocations,'unit_id')
  const cred=by(t.student_verification_events,'student_id')
  const payment=by(t.contribution_payment_records,'contribution_id')
  const deliveredAt=r=>events.get(r.id)?.find(e=>e.status==='delivered')?.occurred_at
  const roster=t.reservations
  check('Tam 800 öğrenci ve 2.500 rezervasyon',t.students.length===800&&roster.length===2500)
  check('240/803 arşiv ve 560/1697 yeni kayıt',t.students.filter(generated).length===560&&roster.filter(generated).length===1697)
  check('11 özgün işletme ve 11 özgün paket',t.businesses.length===11&&t.packages.length===11&&
    src.main.catalog.packages.every(x=>t.packages.some(row=>row.name===x.name&&row.image_path===x.imagePath)))
  check('Tekil PK ve eksiksiz köken',Object.entries(t).every(([table,rows])=>indexes[table].size===rows.length&&rows.every(r=>p[r.id])))
  const sourceMap=new Map(t.source_id_map.map(r=>[r.batch_id+':'+r.source_entity+':'+r.source_id,r]))
  check('Kaynak eşleme benzersiz ve hedefi mevcut',sourceMap.size===t.source_id_map.length&&
    t.source_id_map.every(r=>get(r.target_entity,r.target_id)&&get('source_batches',r.batch_id)))
  const mainBatch=t.source_batches.find(b=>b.source_key.includes('Web')).id
  const askBatch=t.source_batches.find(b=>b.source_key.includes('Askida')).id
  const seeds=[
    [mainBatch,'catalog.businesses',src.main.catalog.businesses],[mainBatch,'catalog.packages',src.main.catalog.packages],
    ...Object.entries(src.main.demoCrm).filter(([,r])=>Array.isArray(r)).map(([name,r])=>[mainBatch,'demoCrm.'+name,r]),
    ...Object.entries(src.askida).filter(([,r])=>Array.isArray(r)).map(([name,r])=>[askBatch,name,r]),
  ]
  check('Kaynakların tüm dizi kayıtları eşlendi',seeds.every(([batch,name,rows])=>rows.every(r=>sourceMap.has(batch+':'+name+':'+r.id))))
  check('29 tarihsel askıda bağı korunuyor',roster.filter(r=>r.source_eligibility_status==='legacy_unverified').length===29)
  check('Rezervasyon öğrenci ve paket bağlantıları ve adetler',roster.every(r=>
    get('students',r.student_id)&&ms(r.booked_at)>=ms(get('students',r.student_id).created_at)&&
    items.get(r.id)?.every(i=>get('packages',i.package_id)?.business_id===r.business_id&&i.kind===r.kind&&
      i.ordered_quantity>=i.delivered_quantity&&(r.current_status==='delivered'?i.delivered_quantity>=0:i.delivered_quantity===0)&&
      (r.kind==='standard'||i.unit_price_kurus===0))))
  check('Rezervasyon terminal tarihleri',roster.every(r=>events.get(r.id)?.every(e=>
    !e.occurred_at||(ms(e.occurred_at)<=complete&&ms(e.occurred_at)>=ms(r.booked_at)))))
  check('Tamamlanmış olaylar kesim öncesi',Object.entries(t).every(([table,rs])=>rs.every(r=>
    Object.entries(r).every(([field,value])=>value===null||!value||
      !['occurred_at','opened_at','received_at','transferred_at','attributed_at','allocated_at','ended_at','approved_at','reviewed_at'].includes(field)||
      ms(value)<=complete))))
  check('Yeni rezervasyon doğrulaması ve teslim penceresi',roster.filter(generated).every(r=>{
    const w=get('pickup_windows',r.pickup_window_id)
    const at=deliveredAt(r)
    return cred.get(r.student_id)?.some(v=>v.status==='verified'&&v.occurred_at&&ms(v.occurred_at)<=ms(r.booked_at))&&
      w&&ms(r.booked_at)<ms(w.starts_at)&&(!at||(ms(at)>=ms(w.starts_at)))
  }))
  const delivered=by(roster.filter(r=>r.current_status==='delivered'),'student_id')
  function physicalBefore(student,time){
    return (delivered.get(student)??[]).filter(r=>ms(deliveredAt(r))<time)
      .flatMap(r=>items.get(r.id)).reduce((sum,i)=>sum+i.delivered_quantity,0)
  }
  check('Yeni askıda uygunluğu olaydan önceki fiziksel teslimle eşleşiyor',t.suspended_package_allocations.filter(generated).every(a=>{
    const r=get('reservations',get('reservation_items',a.reservation_item_id).reservation_id)
    const count=physicalBefore(r.student_id,ms(a.allocated_at))
    return count>=8&&count===a.eligibility_delivered_count&&r.kind==='suspended'
  }))
  check('Etkin veya teslimli çift tahsis yok',Array.from(allocations.values()).every(rs=>rs.filter(a=>!a.ended_at||a.outcome==='delivered').length<=1))
  check('Yeniden yayın koşulları ve tek ödeme',t.suspended_package_events.filter(e=>e.event_kind==='republished').every(e=>{
    const a=get('suspended_package_allocations',e.allocation_id)
    const w=get('pickup_windows',e.pickup_window_id)
    return a.outcome==='no_show'&&e.food_safe&&e.available&&ms(a.ended_at)<=ms(e.evaluated_at)&&
      ms(e.occurred_at)<ms(w.ends_at)&&payment.get(e.contribution_id).length===1&&
      allocations.get(e.unit_id).some(next=>ms(next.allocated_at)>ms(e.occurred_at))
  }))
  check('Kampanya atfı tekil ve izinli 7 gün içinde',new Set(t.campaign_attributions.map(x=>x.reservation_id)).size===t.campaign_attributions.length&&
    t.campaign_attributions.every(a=>{
      const r=get('reservations',a.reservation_id)
      const touch=get('campaign_events',a.touch_event_id)
      const consent=get('consent_events',a.consent_event_id)
      const parent=get('communication_consents',consent.consent_id)
      const camp=get('campaigns',touch.campaign_id)
      return r.kind==='standard'&&r.current_status==='delivered'&&consent.status==='granted'&&
        parent.student_id===r.student_id&&parent.channel===camp.channel&&ms(consent.occurred_at)<=ms(touch.occurred_at)&&
        touch.student_id===r.student_id&&ms(touch.occurred_at)<=ms(r.booked_at)&&ms(deliveredAt(r))-ms(touch.occurred_at)<=7*DAY
    }))
  check('İzin kişi/kanal ve olay ilişki bütünlüğü',t.communication_consents.length===1600&&
    new Set(t.communication_consents.map(c=>c.student_id+':'+c.channel)).size===1600&&
    t.consent_events.every(e=>get('communication_consents',e.consent_id)))
  check('SLA ve destek olayları tutarlı',t.support_sla_commitments.every(c=>{
    const ticket=get('support_tickets',c.ticket_id)
    const policy=get('support_sla_policies',c.policy_id)
    const states=t.support_status_events.filter(e=>e.ticket_id===ticket.id)
    const responses=t.support_messages.filter(e=>e.ticket_id===ticket.id)
    return ticket.priority===policy.priority&&ms(c.first_reply_due_at)-ms(ticket.opened_at)===policy.first_reply_minutes*60000&&
      states.every(e=>ms(e.occurred_at)>=ms(ticket.opened_at))&&responses.every(e=>ms(e.occurred_at)>=ms(ticket.opened_at))&&
      (ticket.current_status==='resolved')===states.some(e=>e.status==='resolved')
  }))
  check('Doğrulanmış tekil şikâyet ve tekil telafi',new Set(t.business_trust_events.map(e=>e.complaint_review_id)).size===t.business_trust_events.length&&
    new Set(t.compensation_coupons.map(e=>e.complaint_review_id)).size===t.compensation_coupons.length&&
    t.business_trust_events.every(e=>get('complaint_reviews',e.complaint_review_id).status==='verified'))
  check('Dört öğrenci rozeti teslimden hesaplandı',new Set(derived.students.map(s=>s.badgeCode)).size===4&&
    derived.students.every(s=>{const count=physicalBefore(s.studentId,complete+1);return s.deliveredPackages===count&&s.badgeCode===badge(count)}))
  const sales = roster.filter(r=>r.kind==='standard'&&r.current_status==='delivered').map(r=>{
    const gross=items.get(r.id).reduce((sum,i)=>sum+i.unit_price_kurus*i.delivered_quantity,0)
    const commission=Math.floor((gross*15+50)/100)
    return {gross,commission}
  }).filter(x=>x.gross>0)
  const gross=sales.reduce((sum,x)=>sum+x.gross,0)
  const commission=sales.reduce((sum,x)=>sum+x.commission,0)
  check('Standart komisyon %15, askıda hacim ve komisyon dışı',gross===derived.finance.standardGrossKurus&&
    commission===derived.finance.commissionKurus&&derived.finance.businessShareKurus===gross-commission&&
    derived.finance.suspendedCommissionKurus===0)
  return {checks,sourceChecksum:hash(JSON.stringify(m.sources)),counts:Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v.length]))}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const bundle=read('data/generated/sonlokma-crm-expanded.json')
  console.log(JSON.stringify(validate(bundle),null,2))
}

