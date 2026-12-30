import { coverageStart,demoAnalysisAsOf,localDay } from './overviewDates.ts'
import { createRfm,dayDistance,group,timestamp } from './rfm.ts'
import type { Staff,Tables } from './demoStaff.ts'
import type { Churn,Classification,Demand,Errors,Recommendation,ServiceRisk } from '../src/domain/predictions.ts'
const d=86400000
const date=(day:string)=>Date.parse(day+'T00:00:00+03:00')
const mean=(x:number[])=>x.reduce((s,v)=>s+v,0)/x.length
const share=(n:number,k:number)=>k?n/k:null
const iso=(n:number)=>new Date(n).toISOString()
const names=['Son gözlem','Haftalık tekrar','28 günlük ortalama','Üstel düzeltme'] as const
export function demandValue(values:number[],method:number,step:number){
  if(method===0)return values.at(-1)??0
  if(method===1)return values.at(-7+(step%7))??0
  if(method===2)return mean(values.slice(-28))
  return values.slice(1).reduce((previous,n)=>.25*n+.75*previous,values[0]??0)
}
export function errors(pairs:{actual:number;predicted:number}[]):Errors{
  const delta=pairs.map(row=>row.predicted-row.actual), absolute=delta.map(Math.abs)
  return {mae:mean(absolute),rmse:Math.sqrt(mean(delta.map(value=>value*value))),
    wape:share(absolute.reduce((a,b)=>a+b,0),pairs.reduce((a,b)=>a+b.actual,0)),bias:mean(delta),n:pairs.length}
}
export const riskTier=(days:number)=>days>=60?'passive':days>=45?'high':days>=30?'medium':'low'
export function becomesPassive(last:number,end:number,future:number[]){
  let threshold=date(localDay(last))+60*d
  for(const issued of future){
    if(issued>=threshold&&threshold<end)return true
    threshold=date(localDay(issued))+60*d
  }
  return threshold<end
}
const classification=(tp:number,fp:number,fn:number,tn:number):Classification=>({tp,fp,fn,tn,precision:share(tp,tp+fp),recall:share(tp,tp+fn),f1:share(2*tp,2*tp+fp+fn)})
export function createPredictions(t:Tables,rfm=createRfm(t),asOf=demoAnalysisAsOf){
  const end=Date.parse(asOf),lastFull=date(localDay(end)),start=date(coverageStart)
  const packs=new Map(t.packages.map(row=>[row.id,String(row.category)]))
  const items=group(t.reservation_items,'reservation_id'),status=group(t.reservation_status_events,'reservation_id')
  const businessList=t.businesses.map(row=>({id:String(row.id),name:String(row.name)}))
  const categories=[...new Set(packs.values())].sort()
  const bookings=t.reservations.map(row=>({id:row.id,business:row.business_id,kind:row.kind,time:timestamp(row.booked_at),
    cats:new Set((items.get(row.id)??[]).map(line=>packs.get(line.package_id)))}))
  function evaluate(series:number[],horizon:number,base:number){
    const trainEnd=Math.floor(series.length*.62),validationEnd=Math.floor(series.length*.81)
    const run=(method:number,a:number,b:number)=>{
      const pairs=[]
      for(let origin=a;origin<b;origin+=horizon){
        const train=series.slice(0,origin-1)
        for(let h=0;h<horizon&&origin+h<b;h++)pairs.push({actual:series[origin+h],predicted:demandValue(train,method,h+1)})
      }
      return pairs
    }
    const sufficient=series.length>=45&&series.filter(n=>n>0).length>=30
    const methods=sufficient?names.map((name,i)=>{
      const validation=run(i,trainEnd,validationEnd)
      return {name,validation:errors(validation),test:errors(run(i,validationEnd,series.length)),residuals:validation.map(row=>Math.abs(row.predicted-row.actual))}
    }):[]
    const best=methods.length?methods.reduce((winner,row,i)=>row.validation.mae<methods[winner].validation.mae?i:winner,0):-1
    const residuals=best<0?[]:[...methods[best].residuals].sort((a,b)=>a-b)
    const spread=residuals.length>=30?residuals[Math.ceil(residuals.length*.9)-1]:null
    const forecast=best<0?[]:Array.from({length:horizon},(_,index)=>{
      const value=Math.max(0,demandValue(series,best,index+1))
      return {date:localDay(lastFull+(index+1)*d),value,low:spread===null?null:Math.max(0,value-spread),high:spread===null?null:value+spread}
    })
    const range=(first:number,to:number)=>localDay(base+first*d)+' – '+localDay(base+(to-1)*d)
    return {method:best<0?null:names[best],forecast,methods:methods.map(({name,validation,test})=>({name,validation,test})),
      periods:{train:range(0,trainEnd),validation:range(trainEnd,validationEnd),test:range(validationEnd,series.length)}}
  }
  function demand(p:URLSearchParams):Demand|null{
    const horizon=Number(p.get('horizon')??14),kind=p.get('kind')??'standard',business=p.get('business'),category=p.get('category')
    if(![7,14,30].includes(horizon)||!['standard','suspended'].includes(kind)||
      (business&&!businessList.some(row=>row.id===business))||(category&&!categories.includes(category)))return null
    // The supplemented askıda period starts November; earlier sparse archive is not a continuous demand baseline.
    const base=kind==='suspended'?date('2026-11-01'):start
    const span=Math.max(0,Math.round((lastFull-base)/d))
    function series(cat:string|null){
      const bins=Array<number>(span).fill(0)
      for(const row of bookings){
        if(row.kind!==kind||row.time<base||row.time>=lastFull||(business&&business!==row.business)||(cat&&!row.cats.has(cat)))continue
        const index=Math.floor((row.time-base)/d)
        if(Number.isInteger(index)&&index>=0&&index<bins.length)bins[index]++
      }
      return bins
    }
    const values=series(category),estimate=evaluate(values,horizon,base)
    return {version:'demand-walk-v1',asOf:iso(end),kind,horizon,days:span,observations:values.reduce((a,b)=>a+b,0),
      history:values.map((value,index)=>({value,date:localDay(base+index*d)})).slice(-45),...estimate,
      options:{categories,businesses:businessList},categories:categories.map(label=>{
        const result=evaluate(series(label),horizon,base)
        return {label,total:result.method?result.forecast.reduce((s,row)=>s+row.value,0):null,method:result.method}
      })}
  }
  function churn(actor:Staff):Churn{
    const students=[...rfm.profiles.keys()].map(String)
    const blocks=[date('2026-09-01'),date('2026-11-01')]
    const assess=(when:number,index:number)=>{
      let tp=0,fp=0,fn=0,tn=0
      students.forEach((id,position)=>{
        if(position%2!==index)return
        const last=rfm.history(id,when).at(-1)
        if(!last||dayDistance(last.date,when)>=60)return
        const outcome=becomesPassive(last.date,when+30*d,rfm.history(id,when+30*d).filter(row=>row.date>=when).map(row=>row.date))
        const alert=dayDistance(last.date,when)>=45
        if(outcome&&alert)tp++;else if(alert)fp++;else if(outcome)fn++;else tn++
      })
      return classification(tp,fp,fn,tn)
    }
    const counts={low:0,medium:0,high:0,passive:0,never:0}
    for(const id of students){
      const last=rfm.history(id,end).at(-1)
      if(!last)counts.never++
      else counts[riskTier(dayDistance(last.date,end))]++
    }
    const tiers=[['low','Düşük','0–29 gün'],['medium','Orta','30–44 gün'],['high','Yüksek','45–59 gün']] as const
    const operation=businessList.flatMap(row=>{
      const sampled=(from:number,to:number)=>bookings.filter(entry=>entry.kind==='standard'&&entry.business===row.id&&entry.time>=from&&entry.time<to)
      const current=sampled(lastFull-30*d,lastFull), prior=sampled(lastFull-60*d,lastFull-30*d)
      if(current.length<10||prior.length<10)return []
      const outcome=(rows:typeof bookings,kind:string,cut:number)=>rows.filter(entry=>(status.get(entry.id)??[]).some(event=>event.status===kind&&
        timestamp(event.occurred_at)<cut&&(kind!=='canceled'||event.actor_kind==='business'))).length
      return [{...row,current:current.length,prior:prior.length,cancel:outcome(current,'canceled',end),priorCancel:outcome(prior,'canceled',lastFull-30*d),
        noShow:outcome(current,'no_show',end)}]
    })
    return {version:'inactivity-rule-v1',asOf:iso(end),horizon:30,eligible:counts.low+counts.medium+counts.high,passive:counts.passive,never:counts.never,
      tiers:tiers.map(([key,label,condition])=>({key,label,condition,count:actor.role==='MARKETING'&&counts[key]>0&&counts[key]<5?null:counts[key]})),
      validation:assess(blocks[0],0),test:assess(blocks[1],1),periods:{validation:'1 Eylül → 1 Ekim',test:'1 Kasım → 1 Aralık'},
      ...(actor.role==='ADMIN'?{business:operation}:{})}
  }
  function recommendations(actor:Staff,service:ServiceRisk|null,opportunities:{label:string;life:string;eligible:number}[],available:number):Recommendation[]{
    const out:Recommendation[]=[]
    if(actor.role!=='SUPPORT'){
      const risk=churn(actor)
      const proposed:Record<string,{group:string;action:string}>={never:{group:'Kazanım',action:'İlk sipariş kitle taslağını aç'},
        risk:{group:'Bağlılık',action:'Yeniden etkileşim kitlesini incele'},passive:{group:'Bağlılık',action:'Yeniden kazanım kitlesini incele'},
        recent:{group:'Bağlılık',action:'Sadakat kitlesini incele'}}
      for(const row of opportunities){
        if(row.eligible<5||!proposed[row.life])continue
        const {group,action}=proposed[row.life]
        out.push({id:row.life,group,title:row.label,count:row.eligible,
          priority:row.life==='risk'&&(risk.tiers.find(item=>item.key==='high')?.count??0)>0?'Yüksek':row.eligible>=100?'Orta':'Düşük',
          detail:'Uygulama içi kanal izni bulunan güncel kitle. Kanal değişirse uygunluk yeniden hesaplanır.',
          action,href:'/pazarlama?life='+row.life+'&cut='+localDay(end-1)})
      }
      const categoryForecast=demand(new URLSearchParams({horizon:'7'}))?.categories.filter(row=>row.total!==null).sort((a,b)=>b.total!-a.total!)[0]
      if(categoryForecast&&categoryForecast.total!>0)out.push({id:'category',group:'Bağlılık',title:categoryForecast.label+' · kategori fırsatı',
        count:Math.round(categoryForecast.total!),priority:'Düşük',detail:'Yedi günlük rezervasyon kestirimi. Aday öğrenci sayısı henüz belirlenmedi.',
        action:'Kategori kitlesini incele',href:'/pazarlama?category='+encodeURIComponent(categoryForecast.label)+'&cut='+localDay(end-1)})
      if(available>0)out.push({id:'suspended',group:'Dayanışma',title:'Yayındaki askıda paketler',count:available,priority:'Orta',
        detail:'Kaynak kesiminde kullanılabilir paket. Öğrenci tahsisi web uygunluk sözleşmesine bağlıdır.',action:'Askıda Paket’i aç',href:'/askida-paket'})
      for(const row of risk.business??[])if(row.cancel>=2&&row.cancel/row.current>row.priorCancel/row.prior+.05)out.push({
        id:row.id,group:'Operasyon',title:row.name,count:row.cancel,priority:'Orta',detail:'İşletme kaynaklı iptal payı önceki dönemi 5 puandan fazla aştı.',
        action:'İşletmeleri incele',href:'/isletmeler'})
    }
    if(service)for(const key of ['overdue','approaching'] as const){
      if(!service[key])continue
      out.push({id:key,group:'Destek',title:key==='overdue'?'İlk yanıt süresi aşılanlar':'İlk yanıt hedefi yaklaşanlar',count:service[key],
        priority:'Yüksek',detail:'Yetkili yanıtsız kuyruktaki doğrulanmış SLA son tarihleri.',action:'Destek kuyruğunu aç',
        href:'/musteri-hizmetleri?kuyruk=1&sla='+(key==='overdue'?'overdue':'waiting')})
    }
    return out.sort((a,b)=>['Yüksek','Orta','Düşük'].indexOf(a.priority)-['Yüksek','Orta','Düşük'].indexOf(b.priority)||b.count-a.count)
  }
  return {demand,churn,recommendations}
}
