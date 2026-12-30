import {readOverviewRange,demoAnalysisAsOf} from './overviewDates.ts'
import { scenarioInputs,scenarioNames,type Scenario,type ScenarioResult,type ScenarioValues } from '../src/domain/decisionLab.ts'
import { segments } from '../src/domain/analytics.ts'
import { noRules } from '../src/domain/marketing.ts'
import type { Staff } from './demoStaff.ts'
import type { createOlap } from './olap.ts'
import type { createMarketing } from './marketing.ts'
import type { createPredictions } from './predictions.ts'
import type { Ticket } from '../src/domain/support.ts'

const rounded=(v:number)=>Math.round(v)
const expected=(v:number)=>Math.round(v*100)/100
const ratio=(a:number,b:number)=>b?a/b:null
export function scenarioAccess(role:Staff['role']):Scenario[]{
  return role==='ADMIN'?Object.keys(scenarioNames) as Scenario[]:role==='MARKETING'?['winback','discount']:['sla']
}
export function createScenarios(olap:ReturnType<typeof createOlap>,marketing:ReturnType<typeof createMarketing>,
  predictions:ReturnType<typeof createPredictions>,tickets:(actor:Staff,p:URLSearchParams)=>Ticket[],asOf=demoAnalysisAsOf){
  function run(actor:Staff,body:unknown):{status:number;error?:string;result?:ScenarioResult}{
    const reject=(status:number,error:string)=>({status,error})
    if(!body||typeof body!=='object'||Array.isArray(body))return reject(400,'Senaryo girdisi gerekli.')
    const b=body as {scenario:Scenario;values:ScenarioValues;from?:string;to?:string;channel?:string;funding?:string;audience?:string[];kind?:string;source?:string}
    const kind=b.kind??'standard',source=b.source??'historical',channel=b.channel??'uygulama',funding=b.funding??'business'
    if(!scenarioAccess(actor.role).includes(b.scenario))return reject(403,'Senaryoya erişilemez.')
    const inputs=scenarioInputs[b.scenario].filter(input=>actor.role==='ADMIN'||!['aov','cost'].includes(input.key))
    if(!b.values||typeof b.values!=='object'||Array.isArray(b.values)||Object.keys(b.values).some(key=>!inputs.some(input=>input.key===key))||
      !['standard','suspended'].includes(kind)||!['historical','forecast'].includes(source)||!['uygulama','e-posta'].includes(channel)||
      !['business','platform'].includes(funding)||(source==='forecast'&&b.scenario!=='discount')||
      (b.audience!==undefined&&(!Array.isArray(b.audience)||b.audience.length<1||b.audience.length>5||
        b.audience.some(s=>typeof s!=='string'||!(['never','risk','passive','recent'].includes(s)||(s.startsWith('rfm:')&&Object.hasOwn(segments,s.slice(4))))))))
      return reject(400,'Varsayım, kanal veya kitle kapsamı geçersiz.')
    const values:ScenarioValues={}
    for(const {key,min,max,value,step} of inputs){
      const input=b.values[key]??value
      if(typeof input!=='number'||!Number.isFinite(input)||input<min||input>max||Math.abs((input-min)/step-Math.round((input-min)/step))>1e-7)
        return reject(400,'Sayısal sınır aşıldı: '+key)
      values[key]=input
    }
    const p=new URLSearchParams()
    if(b.from||b.to){p.set('preset','custom');p.set('from',b.from??'');p.set('to',b.to??'')}
    const range=readOverviewRange(p,asOf)?.range
    if(!range)return reject(400,'Tarih aralığı geçersiz.')
    const actual={from:range.from,to:range.to}
    const select=(fact:string,measures:string[],filters:Record<string,string>={})=>{
      // Multiple compatible measures are queried in small batches, preserving each fact grain.
      let data:Record<string,number|null>={}
      for(let i=0;i<measures.length;i+=3){
        const response=olap.query(actor,{...actual,fact,rows:'year',columns:'',depth:'',measures:measures.slice(i,i+3),filters})
        data={...data,...response.result?.total}
      }
      return data
    }
    const result:ScenarioResult={version:'what-if-v1',...actual,asOf:new Date(range.end).toISOString(),method:'Kullanıcı varsayımlı karşı-olgusal hesap',
      assumptions:{values,channel,funding,kind,source,audience:[...new Set(b.audience??['risk'])]},metrics:[],
      notes:['Sonuçlar sentetik kaynak ve kullanıcı varsayımlarına dayanır. Kaynak kayıtlarına yazılmaz.']}
    const add=(label:string,base:number|null,value:number|null,unit:ScenarioResult['metrics'][number]['unit']='count')=>{
      const change=base===null||value===null?null:value-base
      result.metrics.push({label,unit,base,value,change,relative:base===null||change===null?null:ratio(change,base)})
    }
    const finance=(gross:number,fee:number,cost=0)=>{add('Standart işlem hacmi',null,gross,'money');add('Platform komisyonu',null,fee,'money');
      add('Hesaplanan işletme payı',null,gross-fee,'money');add('Maliyet sonrası platform katkısı',null,fee-cost,'money')}
    switch(b.scenario){
      case 'commission':{
        const base=select('finance',['gross','fee']),gross=base.gross??0,fee=base.fee??0
        const next=rounded(gross*(1+values.lift/100)),nextFee=values.rate===15&&values.lift===0?fee:rounded(next*values.rate/100)
        add('Standart işlem hacmi',gross,next,'money');add('Platform komisyonu',fee,nextFee,'money')
        add('Hesaplanan işletme payı',gross-fee,next-nextFee,'money')
        result.notes.push('Temel komisyon işlem başına %15 ve kuruşa yuvarlanır. Senaryo toplam üzerinden yaklaşık sonuç üretir.')
        break}
      case 'discount':{
        const reservations=select('reservation',['reservations','delivered'],{kind:'Standart'})
        const forecast=source==='forecast'?predictions.demand(new URLSearchParams({horizon:'14'})):null
        if(source==='forecast'&&!forecast?.forecast.length)return reject(422,'Bu seri için tahmin yok.')
        const base=source==='forecast'?forecast!.forecast.reduce((sum,row)=>sum+row.value,0):reservations.reservations??null
        const simulate=(discount:number,lift:number)=>{
          const bookings=base===null?null:expected(base*(1+lift/100))
          const delivered=bookings===null?null:expected(bookings*values.completion/100)
          const face=rounded((delivered??0)*(values.aov??0)*100)
          const subsidy=rounded(face*discount/100)
          const gross=funding==='business'?face-subsidy:face
          return {bookings,delivered,gross,fee:rounded(gross*.15),cost:rounded((values.cost??0)*100)+(funding==='platform'?subsidy:0),subsidy}
        }
        const calc=simulate(values.discount,values.lift)
        add('Beklenen rezervasyon',base,calc.bookings);add('Beklenen ücretli teslim',source==='forecast'?null:reservations.delivered??null,calc.delivered)
        if(actor.role==='ADMIN'){finance(calc.gross,calc.fee,calc.cost);add('İndirim finansmanı',null,calc.subsidy,'money')}
        result.heat=[0,10,20,30,40].flatMap(discount=>[-20,0,20,40,60].map(lift=>{
          const cell=simulate(discount,lift)
          return {discount,lift,value:actor.role==='ADMIN'?cell.fee:cell.delivered??0}
        }))
        result.notes.push('İndirim ve talep bağımsız girdilerdir. İşletme indirimi işlem tabanını düşürür. Platform indirimi platform katkısından düşülür.')
        if(source==='forecast')result.notes.push('14 günlük model tabanı. Ayrılmış testte seçilen standart yöntem son gözlem referansını geçemedi. Hata bandı bir güven aralığı değildir.')
        break}
      case 'winback':{
        const found=marketing.audience({channel,rules:noRules},range.to,result.assumptions.audience)
        const eligible=found?.eligible??0,hidden=actor.role==='MARKETING'&&eligible>0&&eligible<5
        const converted=expected(eligible*values.conversion/100),bookings=expected(converted*values.frequency)
        const delivered=expected(bookings*values.completion/100)
        add('İzinli öğrenci',null,hidden?null:eligible);add('Beklenen dönüşen öğrenci',0,hidden?null:converted)
        add('Ek rezervasyon',0,hidden?null:bookings);add('Ek ücretli teslim',0,hidden?null:delivered)
        if(actor.role==='ADMIN'){const gross=rounded(delivered*values.aov*100);finance(gross,rounded(gross*.15),rounded(values.cost*100))}
        result.notes.push('Yaşam döngüsü ve RFM birleşimi benzersiz öğrenciler üzerinde değerlendirilir. Analiz başlangıcı geçmiş yaşam döngüsü özetiyle değiştirilmez. Kanal izni kesime bağlıdır.')
        break}
      case 'delivery':{
        const base=select('reservation',['reservations','delivered','canceled','noShow','physical'],{kind:kind==='standard'?'Standart':'Askıda'})
        const prevented=(base.canceled??0)*values.cancellation/100+(base.noShow??0)*values.noShow/100
        const extra=expected(prevented*values.completion/100), delivered=base.delivered??0
        add('Rezervasyon',base.reservations??0,base.reservations??0);add('Teslim',delivered,expected(delivered+extra))
        add('İptal',base.canceled??0,expected((base.canceled??0)*(1-values.cancellation/100)))
        add('Teslim alınmadı',base.noShow??0,expected((base.noShow??0)*(1-values.noShow/100)))
        const remaining=expected((base.reservations??0)-(delivered+extra)-expected((base.canceled??0)*(1-values.cancellation/100))-
          expected((base.noShow??0)*(1-values.noShow/100)))
        add('Açık veya diğer',expected((base.reservations??0)-delivered-(base.canceled??0)-(base.noShow??0)),remaining)
        const average=ratio(base.physical??0,delivered)
        add('Fiziksel paket',base.physical??0,average===null?null:expected((base.physical??0)+extra*average))
        result.notes.push('Önlenen ancak teslim edilmeyen vaka açık veya diğer grubunda kalır. Fiziksel paket için kaynak teslim başına ortalama kullanılır.')
        break}
      case 'solidarity':{
        const base=select('suspended',['funded','fundedAmount','suspendedDelivered'])
        const added=rounded(values.gifts*values.gift*100),per=rounded(values.package*100),units=Math.floor(added/per)
        add('Ek finansman',0,added,'money');add('Ek tam paket',0,units);add('Kullanılmamış ek finansman',0,added%per,'money')
        add('Beklenen ek fiziksel teslim',0,expected(units*values.completion/100))
        add('Kesit finansmanı + ek katkı',base.fundedAmount??0,(base.fundedAmount??0)+added,'money')
        result.notes.push('Öğrenci fiyatı ve komisyon 0 TL. Tam paket hesabı yalnız ek finansman üzerinden yapılır.')
        break}
      case 'sla':{
        const population=tickets(actor,p).filter(row=>row.replyHours!==null&&row.due&&
          (row.priority==='urgent'||row.priority==='normal')&&Date.parse(row.due)>=range.start&&Date.parse(row.due)<range.end)
        const inside=(improvement:number)=>population.filter(row=>row.replyHours!*(1-improvement/100)<=(row.priority==='urgent'?2:24)).length
        const base=inside(0),next=inside(values.improvement)
        add('İlk yanıt SLA başarısı',ratio(base,population.length),ratio(next,population.length),'ratio')
        add('Hedef içinde',base,next);add('Hedef dışında',population.length-base,population.length-next)
        result.notes.push('Payda yalnız gözlenmiş ilk insan yanıtı ve vade kanıtı bulunan talepler. Yanıtsız ve eksik kayıtlar dışarıda.')
        break}
    }
    return {status:200,result}
  }
  return {run}
}
