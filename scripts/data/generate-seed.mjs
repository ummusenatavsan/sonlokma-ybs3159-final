import { mkdirSync,writeFileSync } from 'node:fs'
import { DAY,defaults,files,hash,iso,makeContext,ms,read,root } from './seed-core.mjs'
import { importSeed } from './import-seed.mjs'
import { createScenarios } from './scenarios.mjs'
import { createEngagement } from './engagement.mjs'
import { summarizeAnalytics } from './seed-analytics.mjs'
import { validate } from './validate-seed.mjs'

export function generate(parameters={}){
  const params={...defaults,...parameters}
  const ctx=makeContext(params)
  const sources=importSeed(ctx)
  const scenario=createScenarios(ctx,sources)
  const trust=createEngagement(ctx,scenario,sources)
  const {tables:t,cutoff}=ctx
  const items=Map.groupBy(t.reservation_items,r=>r.reservation_id)
  const delivered=new Map(t.reservation_status_events.filter(r=>r.status==='delivered').map(r=>[r.reservation_id,r.occurred_at]))
  const sales=t.reservations.filter(r=>r.kind==='standard'&&r.current_status==='delivered').map(r=>{
    const gross=items.get(r.id).reduce((sum,i)=>sum+i.delivered_quantity*i.unit_price_kurus,0)
    const at=delivered.get(r.id)
    return {reservationId:r.id,studentId:r.student_id,businessId:r.business_id,grossKurus:gross,
      commissionKurus:Math.floor((gross*15+50)/100),deliveredAt:at}
  }).filter(r=>r.grossKurus>0)
  const paid=Map.groupBy(sales,r=>r.studentId)
  const localDay=time=>iso(ms(time)+3*HOUR).slice(0,10)
  const dayGap=(later,earlier)=>Math.round((ms(localDay(later))-ms(localDay(earlier)))/DAY)
  const score=(value,limits)=>limits.filter(x=>value>=x).length
  const derivedStudents=scenario.derivedStudents.map(s=>{
    const purchases=(paid.get(s.studentId)??[]).sort((a,b)=>ms(a.deliveredAt)-ms(b.deliveredAt))
    const last=purchases.at(-1)?.deliveredAt??null
    const frequency=purchases.length
    const monetary=purchases.reduce((sum,x)=>sum+x.grossKurus,0)
    const recency=last===null?null:dayGap(cutoff,last)
    const groups=[]
    if(!frequency)groups.push('no_paid_delivery')
    else if(frequency===1)groups.push('first_paid_delivery')
    else groups.push(frequency>=8?'high_frequency':'repeat')
    if(recency!==null&&recency>=60)groups.push('inactive')
    if(recency!==null&&recency>=45&&recency<60)groups.push('inactivity_risk_demo')
    return {...s,firstPaidAt:purchases[0]?.deliveredAt??null,lastPaidAt:last,groups,
      rfm:{recency,frequency,monetary,r:recency===null?null:5-params.rfmThresholds.recency.filter(x=>recency>x).length,
        f:frequency?score(frequency,params.rfmThresholds.frequency):null,m:frequency?1+score(monetary,params.rfmThresholds.monetary):null},
    }
  })
  const contributions=new Map(t.suspended_contributions.map(c=>[c.id,c]))
  const payments=Map.groupBy(t.contribution_payment_records.filter(p=>p.status==='simulated_paid'),p=>contributions.get(p.contribution_id).volunteer_id)
  const donors=t.volunteers.map(v=>{
    const dates=(payments.get(v.id)??[]).map(p=>p.occurred_at).sort()
    const last=dates.at(-1)??null
    return {volunteerId:v.id,firstPaidAt:dates[0]??null,lastPaidAt:last,
      state:last===null?'never_contributed':dayGap(cutoff,last)>=90?'inactive':'recent',
    }
  })
  const standardGrossKurus=sales.reduce((sum,r)=>sum+r.grossKurus,0)
  const commissionKurus=sales.reduce((sum,r)=>sum+r.commissionKurus,0)
  const bundle={
    metadata:{synthetic:true,parameters:params,sources:files.map(([source,path,sha256])=>({source,path,sha256})),
      coverage:{archiveStandardEndExclusive:'2026-11-01T00:00:00+03:00',archiveSuspendedAsOf:'2026-12-24T12:00:00+03:00',
        demoStart:params.periodStart,demoAsOf:params.analysisAsOf},clockAssumption:'elapsed',currency:'TRY',monetaryUnit:'kurus'},
    tables:t,provenance:ctx.provenance,
    derived:{students:derivedStudents,volunteers:donors,analytics:summarizeAnalytics(t,sales,derivedStudents,donors),businesses:[...trust].map(([businessId,b])=>({businessId,...b})),
      finance:{sales,standardGrossKurus,commissionKurus,businessShareKurus:standardGrossKurus-commissionKurus,
        suspendedCommissionKurus:0,contributionKurus:t.contribution_payment_records.reduce((sum,r)=>sum+r.amount_kurus,0)}},
  }
  return bundle
}

const HOUR=3600000

function write(path,value){
  writeFileSync(new URL('data/generated/'+path,root),JSON.stringify(value,null,2)+'\n')
}

const overrides=process.argv[2]?read(process.argv[2]):{}
const output=generate(overrides)
const summary=validate(output)
const again=generate(overrides)
const fingerprint=hash(JSON.stringify(output))
if(hash(JSON.stringify(again))!==fingerprint) throw Error('Seed tekrarı farklı çıktı verdi')
summary.checks.push('Aynı seed ve parametreler birebir aynı veri ve kimlikleri üretti')
mkdirSync(new URL('data/generated/',root),{recursive:true})
write('sonlokma-crm-expanded.json',output)
write('metadata.json',{...output.metadata,fingerprint})
write('data-quality-summary.json',{...summary,fingerprint})
console.log(JSON.stringify({fingerprint,checks:summary.checks.length,counts:summary.counts},null,2))

