import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const root = new URL('../../', import.meta.url)
const read = path => readFileSync(new URL(path, root))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = path => JSON.parse(read(path))
const group = (rows, key) => Map.groupBy(rows, typeof key==='function'?key:r=>r[key])
const date = value => value == null ? NaN : Date.parse(value)
const H = 3600000
const D = 24 * H
const local = value => new Date(date(value) + 3 * H).toISOString().slice(0, 10)
const days = (end, begin) => (date(local(end)) - date(local(begin))) / D
const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0)
const count = rows => Object.fromEntries([...Map.groupBy(rows, x => x)].map(([k, v]) => [k, v.length]))
const badge = n => n >= 15 ? 'sonlokma-elcisi' : n >= 8 ? 'dayanisma-dostu' : n >= 3 ? 'bilincli-tuketici' : 'yeni-kurtarici'
const duplicate = (rows, key) => [...Map.groupBy(rows, key).values()].flatMap(g => g.length > 1 ? g : [])
const expectedDigests = {
  'data/SonLokma_Web_Veri_Seti.json': '7483d5eb48b6833485b862e828643cd29b007754bc9938dad79990e69829f5db',
  'data/SonLokma_Askida_Paket_Sentetik_Veri.json': '2e658878c70668381369fc163e0c5a0c4a6c65c8e1da05ffffa09a4964c09d8d',
}
const bundlePath = 'data/generated/sonlokma-crm-expanded.json'
const bundle = json(bundlePath)
const metadata = json('data/generated/metadata.json')
const oldSummary = json('data/generated/data-quality-summary.json')
const {tables:t,provenance:p,derived} = bundle
const cutoff = bundle.metadata.parameters.analysisAsOf
const tables = Object.entries(t)
const counts = Object.fromEntries(tables.map(([name,rows])=>[name,rows.length]))
const records = sum(tables, ([,rows]) => rows.length)
const identity = Object.fromEntries(tables.map(([k,v])=>[k,new Map(v.map(r=>[r.id,r]))]))
const get = (table, id) => identity[table]?.get(id)
const src = json('data/SonLokma_Web_Veri_Seti.json')
const ask = json('data/SonLokma_Askida_Paket_Sentetik_Veri.json')
const tests = []
function test(id, purpose, expected, offenders, observed, resolution, severity='FAIL') {
  tests.push({id,purpose,expected,observed,affected:offenders.length,
    sampleIds:offenders.slice(0,5).map(r=>typeof r==='object'?r.id:r),
    status:offenders.length?severity:'PASS',resolution})
}
function notRun(id,purpose,expected,reason) {
  tests.push({id,purpose,expected,observed:reason,affected:null,sampleIds:[],status:'NOT RUN',resolution:'Uygun ortam veya veri sağlandığında ayrı doğrula.'})
}
const reportRows = new Map([...read('docs/sentetik-veri-raporu.md').toString().matchAll(/^\| ([a-z_]+) \| ([0-9]+) \|/gm)].map(m=>[m[1],Number(m[2])]))
const fp = sha(JSON.stringify(bundle))
test('B01','JSON ve eş parmak izi','Üç JSON okunur, mantıksal parmak izleri eşit',
  [metadata.fingerprint,oldSummary.fingerprint].filter(x=>x!==fp),fp,'Aynı üretim çıktısını birlikte yayımla.')
const exact = {students:800,reservations:2500,businesses:11,packages:11,volunteers:100,suspended_contributions:300,support_tickets:200,campaigns:8,campaign_events:1800}
test('B02','Hacim hedefleri','800/2500/11/11 ve demo hacimleri; 50 tablo, 32210 satır',
  [...Object.keys(exact).filter(k=>counts[k]!==exact[k]),...(tables.length===50&&records===32210?[]:['table/row totals'])],
  {...exact,...Object.fromEntries(Object.keys(exact).map(k=>[k,counts[k]])),tables:tables.length,records},'Kaynak ID eşlemesini denetle.')
test('B03','PK ve UUID','Her tabloda tekil geçerli UUID',tables.flatMap(([,rs])=>[
  ...duplicate(rs,r=>r.id),...rs.filter(r=>!/^\p{ASCII}{36}$/u.test(r.id??'')||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(r.id??''))]),
  'Tablo düzeyinde PK tekrarları tarandı.','Kimlik üretimini ve eşlemeyi düzelt.')
test('B04','Kaynak dosya checksum','İki arşiv Aşama 05 ile aynı',
  Object.keys(expectedDigests).filter(path=>sha(read(path))!==expectedDigests[path]),
  Object.fromEntries(Object.keys(expectedDigests).map(path=>[path,sha(read(path))])),'Arşiv sürümünü teyit et.')
test('B05','Kalite özeti ve tablo raporu mutabakatı','Tüm 50 tablo sayısı eşleşir',
  [...Object.keys(counts).filter(k=>counts[k]!==reportRows.get(k)||counts[k]!==oldSummary.counts[k]),...[...reportRows.keys()].filter(k=>!(k in counts))],
  {campaign_audiences:{json:counts.campaign_audiences,summary:oldSummary.counts.campaign_audiences,report:reportRows.get('campaign_audiences')}},
  'Raporu mevcut JSON sayımlarından güncelle, veri satırını değiştirme.')
const sourceRefs=t.source_id_map
const bySource=new Map(sourceRefs.map(s=>[s.batch_id+':'+s.source_entity+':'+s.source_id,s]))
const mainBatch=t.source_batches.find(s=>s.source_key.includes('Web')).id
const askBatch=t.source_batches.find(s=>s.source_key.includes('Askida')).id
const findSource=(batch,entity,id)=>bySource.get(batch+':'+entity+':'+id)
const sourceLists=[
  ...Object.entries(src.catalog).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[mainBatch,'catalog.'+k,v]),
  ...Object.entries(src.demoCrm).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[mainBatch,'demoCrm.'+k,v]),
  ...Object.entries(ask).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[askBatch,k,v]),
]
test('B06','Arşiv eşleme ve FK hedefi','Kaynak dizilerinin her satırı eşlenir',
  [...duplicate(sourceRefs,s=>s.batch_id+':'+s.source_entity+':'+s.source_id),
   ...sourceRefs.filter(s=>!get(s.target_entity,s.target_id)),
   ...sourceLists.flatMap(([batch,entity,rows])=>rows.filter(r=>!findSource(batch,entity,r.id)))],
  sourceRefs.length,'Eksik kanıt için kalite kaydı aç.')
const originalReservations=[...src.demoCrm.reservations.map(x=>[mainBatch,'demoCrm.reservations',x]),
  ...ask.newReservations.map(x=>[askBatch,'newReservations',x])]
test('B07','Arşiv durum ve işlem fiyatı korunumu','803 durum, 803 kalem ve 29 legacy ilişki korunur',
  [...originalReservations.filter(([b,k,r])=>{
    const x=get('reservations',findSource(b,k,r.id)?.target_id)
    return !x||x.current_status!==(r.status==='noShow'?'no_show':r.status)||date(x.booked_at)!==date(r.bookedAt)
  }).map(([, ,r])=>r),
  ...[[mainBatch,'demoCrm.reservationItems',src.demoCrm.reservationItems],[askBatch,'newReservationItems',ask.newReservationItems]]
    .flatMap(([b,k,rows])=>rows.filter(r=>get('reservation_items',findSource(b,k,r.id)?.target_id)?.source_unit_price_kurus!==r.unitPriceAtBookingKurus))],
  {reservations:originalReservations.length,legacy:ask.donations.filter(r=>r.legacyBackfill).length},'Ham snapshotı koru; askıda efektif fiyat ayrı.')
test('B08','Öğrenci ve rezervasyon olası tekrarları','Öğrenci eşlemesi ve öğrenci/işletme/açılış/tür kombinasyonu incelendi',
  duplicate(t.reservations,r=>[r.student_id,r.business_id,r.booked_at,r.kind].join('|')),
  'Aynı kombinasyon tek başına çift kimlik veya sipariş kanıtı değildir.','Çarpışma varsa kalem ve paketle birlikte incele.','WARNING')
test('B09','Kuruş ve adet','Kuruş tam sayı ve negatif değil; teslim adedi sınır içinde',
  [...tables.flatMap(([,rs])=>rs.filter(r=>Object.entries(r).some(([k,v])=>k.endsWith('_kurus')&&v!=null&&(!Number.isSafeInteger(v)||v<0)))),
   ...t.reservation_items.filter(i=>!Number.isInteger(i.ordered_quantity)||i.ordered_quantity<1||!Number.isInteger(i.delivered_quantity)||i.delivered_quantity<0||i.delivered_quantity>i.ordered_quantity)],
  'Tüm kuruş alanları ve rezervasyon kalemleri','Kaynak değeri koruyarak normalize et.')
test('B10','İzinli rezervasyon/destek enumları','Yalnız tanımlanmış durum ve tür',
  [...t.reservations.filter(r=>!['standard','suspended'].includes(r.kind)||!['reserved','delivered','canceled','no_show'].includes(r.current_status)),
   ...t.support_tickets.filter(s=>!['open','in_progress','resolved','closed'].includes(s.current_status))],
  'Rezervasyon ve destek durumları','Şema sözlüğündeki enum eşlemesini düzelt.')
const items=group(t.reservation_items,'reservation_id')
const rEvents=group(t.reservation_status_events,'reservation_id')
const pickup = r=>rEvents.get(r.id)?.find(e=>e.status==='delivered')?.occurred_at
const current=t.reservations
const newRows=current.filter(r=>p[r.id]?.origin==='generated')
const delivered=current.filter(r=>r.current_status==='delivered')
const physical=group(delivered,'student_id')
const deliveredUnits=r=>sum(items.get(r.id)??[],i=>i.delivered_quantity)
test('T01','Rezervasyon tarihleri','Rezervasyon öğrenci oluşturulduktan, teslim açılıştan sonra',
  current.filter(r=>date(r.booked_at)<date(get('students',r.student_id)?.created_at)||
    rEvents.get(r.id)?.some(e=>e.occurred_at&&date(e.occurred_at)<date(r.booked_at))),
  current.length,'Kaynak tarihini değiştirme; arşiv kanıtı ve yeni üretim ayrımını kaydet.')
const timeFields=['occurred_at','reviewed_at','received_at','approved_at','opened_at','transferred_at','booked_at','allocated_at','attributed_at','created_at']
test('T02','Kesim ve geçerli gerçekleşme tarihi','Tamamlanmış zamanlar ≤ 24 Aralık 12.00 TRT',
  tables.flatMap(([,rs])=>rs.filter(r=>timeFields.some(k=>r[k]!=null&&(!Number.isFinite(date(r[k]))||date(r[k])>date(cutoff))))),
  {cutoff,december:'kısmi'},'Gelecek planı ve gerçekleşmiş olayı ayır.')
const verifier=group(t.student_verification_events,'student_id')
const verifiedAt=(student,at)=>{
  const events=(verifier.get(student)??[]).filter(e=>e.occurred_at&&date(e.occurred_at)<=date(at)).sort((a,b)=>date(b.occurred_at)-date(a.occurred_at))
  return events[0]?.status==='verified'
}
test('T03','Yeni işlemlerde doğrulama','Rezervasyon anından önce doğrulama var',
  newRows.filter(r=>!verifiedAt(r.student_id,r.booked_at)),newRows.length,'Yalnız zamanlı doğrulama kanıtı kullan.')
test('T04','Kalem ve işletme bağı','Kalem türü, rezervasyon işletmesi, paket işletmesi ve terminal adet tutarlı',
  current.filter(r=>!items.get(r.id)?.length||items.get(r.id).some(i=>i.kind!==r.kind||i.business_id!==r.business_id||
    get('packages',i.package_id)?.business_id!==r.business_id||(r.current_status!=='delivered'&&i.delivered_quantity!==0))||
    (r.current_status==='delivered'&&deliveredUnits(r)<=0)),
  current.length,'Kalem FK’lerini ve terminal teslim miktarını düzelt.')
const sales=delivered.filter(r=>r.kind==='standard').map(r=>{
  const gross=sum(items.get(r.id),i=>i.delivered_quantity*i.unit_price_kurus)
  return {id:r.id,student:r.student_id,at:pickup(r),gross,fee:Number((BigInt(gross)*15n+50n)/100n)}
}).filter(r=>r.gross>0)
const gross=sum(sales,r=>r.gross),fee=sum(sales,r=>r.fee),donations=sum(t.contribution_payment_records,r=>r.amount_kurus)
const totals={gross,fee,businessShare:gross-fee,donations,suspendedFee:0}
const expectedFinance={gross:19574300,fee:2936154,businessShare:16638146,donations:2673000,suspendedFee:0}
const existing=new Map(derived.finance.sales.map(x=>[x.reservationId,x]))
test('F01','Bağımsız hacim ve komisyon','İstenen tutarlar ve rezervasyon düzeyinde özetle eşleşme',
  [...Object.keys(totals).filter(k=>totals[k]!==expectedFinance[k]),
   ...sales.filter(r=>existing.get(r.id)?.grossKurus!==r.gross||existing.get(r.id)?.commissionKurus!==r.fee)],
  totals,'Standart teslimli kalemden kuruş ve %15 hesapla.')
const payments=group(t.payment_records,'reservation_id')
const redemptions=group(t.promotion_redemptions,'reservation_id')
const catalogPrice=new Map(t.package_price_history.map(row=>[row.package_id,row.amount_kurus]))
test('F02','Ödeme/promosyon/işlem fiyatı','Simüle ödeme = kalem; fiyat farkı promosyon kadar; aktarım yok',
  [...newRows.filter(r=>r.kind==='standard').filter(r=>{
    const line=items.get(r.id)
    const paid=sum(payments.get(r.id)??[],x=>x.amount_kurus)
    const total=sum(line,i=>i.unit_price_kurus*i.ordered_quantity)
    const list=sum(line,i=>catalogPrice.get(i.package_id)*i.ordered_quantity)
    const discount=sum(redemptions.get(r.id)??[],x=>x.discount_kurus)
    return (r.current_status==='reserved'?paid!==0:paid!==total)||total+discount!==list
  }),...(t.business_settlements??[]).filter(r=>r.status==='transferred')],
  {payments:t.payment_records.length,redemptions:t.promotion_redemptions.length,transfers:(t.business_settlements??[]).length},
  'Ödeme kanıtını ve indirim anlık görüntüsünü ayır.')
const rosterBadges=new Map(derived.students.map(s=>[s.studentId,s]))
const paidStudents=group(sales,'student')
function physicalAsOf(student,at,include=true){
  return sum((physical.get(student)??[]).filter(r=>include?date(pickup(r))<=at:date(pickup(r))<at),deliveredUnits)
}
const studentMetrics=t.students.map(s=>{
  const list=(paidStudents.get(s.id)??[]).sort((a,b)=>date(a.at)-date(b.at))
  const n=physicalAsOf(s.id,date(cutoff))
  const last=list.at(-1)
  const recency=last?days(cutoff,last.at):null
  const configuration=bundle.metadata.parameters.rfmThresholds
  const monetary=sum(list,r=>r.gross)
  return {id:s.id,n,badge:badge(n),frequency:list.length,monetary,recency,
    r:recency===null?null:5-configuration.recency.filter(x=>recency>x).length,
    f:list.length?configuration.frequency.filter(x=>list.length>=x).length:null,
    m:list.length?1+configuration.monetary.filter(x=>monetary>=x).length:null}
})
test('S01','Öğrenci rozet seviyesi','800 öğrenci, fiziksel teslim ve dört eşik',
  studentMetrics.filter(s=>rosterBadges.get(s.id)?.badgeCode!==s.badge||rosterBadges.get(s.id)?.deliveredPackages!==s.n),
  count(studentMetrics.map(s=>s.badge)),'Rozeti ücretli işlem sayısı yerine fiziksel teslimle üret.')
test('S02','Ücretli RFM ve 60 gün pasiflik','RFM, yaşam döngüsü ve rozet ayrıdır',
  studentMetrics.filter(s=>{
    const d=rosterBadges.get(s.id)
    return Object.entries({frequency:s.frequency,monetary:s.monetary,recency:s.recency,r:s.r,f:s.f,m:s.m})
      .some(([k,v])=>d?.rfm?.[k]!==v)||
      Boolean(d?.groups?.includes('inactive'))!==(s.recency!==null&&s.recency>=60)||
      Boolean(d?.groups?.includes('no_paid_delivery'))!==(s.recency===null)
  }),{noPaid:studentMetrics.filter(s=>s.recency===null).length,inactive:studentMetrics.filter(s=>s.recency>=60).length},
  'Dinamik kesim ve geçerli ücretli teslimleri kullan.')
function validBadgeCount(e) {
  const itemId=p[e.id]?.reference?.itemId
  const item=get('reservation_items',itemId)
  if(!item)return false
  const reservation=get('reservations',item.reservation_id)
  if(!reservation||reservation.student_id!==e.student_id||pickup(reservation)!==e.effective_at)return false
  const tied=(physical.get(e.student_id)??[]).filter(r=>pickup(r)===e.effective_at)
    .flatMap(r=>items.get(r.id)).filter(i=>i.id.localeCompare(itemId)<=0)
  const previous=physicalAsOf(e.student_id,date(e.effective_at),false)+sum(tied,i=>i.delivered_quantity)-item.delivered_quantity
  return e.delivered_count===previous+item.delivered_quantity&&badge(previous)===e.previous_badge_code
}
test('S03','Rozet değişim zamanı','Tarihli olay aynı teslimde ve doğru eşikte',
  t.student_badge_history.filter(e=>e.effective_at&&(!physical.get(e.student_id)?.some(r=>pickup(r)===e.effective_at)||
    badge(e.delivered_count)!==e.badge_code||!validBadgeCount(e))),
  t.student_badge_history.filter(e=>e.effective_at).length,'Ara teslimleri tarih ve ID ile izlenebilir tut; geçmiş tarih uydurma.')


const auditBusiness = []
const reviews = new Map(t.complaint_reviews.map(x=>[x.id,x]))
const matrix={missing_item:[-3,30],late_pickup:[-2,20],package_canceled:[-5,50],freshness:[-4,40]}
const archiveBusiness=Object.fromEntries(src.catalog.businesses.map(b=>[findSource(mainBatch,'catalog.businesses',b.id)?.target_id,b]))
for(const biz of t.businesses){
  const base=archiveBusiness[biz.id]
  const incidents=t.complaint_reviews.filter(r=>r.business_id===biz.id&&r.status==='verified')
  const moves=t.business_trust_events.filter(e=>e.business_id===biz.id)
  const score=base.trustScorePercent+sum(moves,e=>e.delta)
  const level=score>=97&&base.mapRatingCatalog>=4.7?'sifir-atik-elcisi':score>=94?'guvenilir-esnaf':'ogrenci-dostu'
  auditBusiness.push({id:base.id,dbId:biz.id,name:biz.name,base:base.trustScorePercent,
    verified:incidents.length,moves:moves.map(e=>e.delta),score,rating:base.mapRatingCatalog,previous:base.badgeId,level})
}
const distribution = count(auditBusiness.map(b=>b.level))
const businessDerived=new Map(derived.businesses.map(r=>[r.businessId,r]))
test('I01','İşletme güveni ve rozet','Kaynak baz + tekil hareket; eşikler 97/4,7 ve 94',
  auditBusiness.filter(b=>b.score<0||b.score>100||businessDerived.get(b.dbId)?.score!==b.score||businessDerived.get(b.dbId)?.badge!==b.level),
  {previous:count(auditBusiness.map(b=>b.previous)),current:distribution},'Yalnız hesaplama hatasını düzelt, dağılımı zorla değiştirme.')
test('I02','Şikâyet ve tekil telafi','Doğrulanmış olay, matris ve bir kez etki',
  [...duplicate(t.complaint_reviews,c=>c.business_id+'|'+c.incident_key),
   ...duplicate(t.business_trust_events,e=>e.complaint_review_id+'|'+e.event_kind),
   ...duplicate(t.compensation_coupons,c=>c.complaint_review_id),
   ...t.business_trust_events.filter(e=>e.event_kind==='deduction'&&(reviews.get(e.complaint_review_id)?.status!=='verified'||
     e.delta!==matrix[reviews.get(e.complaint_review_id)?.category]?.[0])),
   ...t.compensation_coupons.filter(c=>reviews.get(c.complaint_review_id)?.status!=='verified'||
     c.percent!==matrix[reviews.get(c.complaint_review_id)?.category]?.[1])],
  {reviews:t.complaint_reviews.length,moves:t.business_trust_events.length,coupons:t.compensation_coupons.length},
  'Olay kimliği, kanıt ve telafi matrisi birlikte uygulanır.')
const allocations=t.suspended_package_allocations
const unitHistory=group(allocations,'unit_id')
const contributionPayments=group(t.contribution_payment_records,'contribution_id')
const askEvents=group(t.suspended_package_events,'contribution_id')
const allocRow=a=>get('reservations',get('reservation_items',a.reservation_item_id)?.reservation_id)
test('A01','Askıda fiyat ve komisyon','Askıda efektif fiyat sıfır ve satış dışında',
  t.reservation_items.filter(i=>i.kind==='suspended'&&i.unit_price_kurus!==0),
  {items:t.reservation_items.filter(i=>i.kind==='suspended').length,legacyPositive:t.reservation_items.filter(i=>i.kind==='suspended'&&i.source_unit_price_kurus>0).length},
  'Ham fiyat korunur, normalize öğrenci tutarı 0 olur.')
const freshAlloc=allocations.filter(a=>p[a.id]?.origin==='generated')
test('A02','Tahsis anı uygunluğu ve kaynağı','8 fiziksel teslim ve doğrulama; öğrenci isteği, manuel atama yok',
  freshAlloc.filter(a=>{
    const r=allocRow(a)
    return !r||!verifiedAt(r.student_id,a.allocated_at)||
      physicalAsOf(r.student_id,date(a.allocated_at),false)<8||
      a.eligibility_delivered_count!==physicalAsOf(r.student_id,date(a.allocated_at),false)||
      !t.allocation_requests.some(x=>x.allocation_id===a.id&&x.student_id===r.student_id&&x.unit_id===a.unit_id)
  }),{new:freshAlloc.length,legacyUnverified:allocations.filter(a=>a.legacy_unverified).length},
  'Etkin kural ve istek bağını aynı anda doğrula.')
const oldAsk=current.filter(r=>r.source_eligibility_status==='legacy_unverified')
test('A03','Tarihsel 29 askıda bağı','Geçmiş uygunluk doğrulanamaz ve yeni kayıt sayılmaz',
  oldAsk, {legacy:oldAsk.length,below8:oldAsk.filter(r=>physicalAsOf(r.student_id,date(r.booked_at),false)<8).length,
    extraSourceCounterOnly:current.filter(r=>r.source_eligibility_status==='source_counter_only').length},
  'Tarihsel eksikliği etiketle. Yeni üretim kontrollerine arşiv anlık görüntüsü taşınmaz.','WARNING')
test('A04','Birim ve aktif tahsis tekilliği','Doğru paket, sıralı aralık ve en fazla tek etkin/teslimli birim',
  [...[...unitHistory.values()].flatMap(rs=>{
    const sorted=[...rs].sort((a,b)=>date(a.allocated_at)-date(b.allocated_at))
    return sorted.filter((a,i)=>(i>0&&(!sorted[i-1].ended_at||date(sorted[i-1].ended_at)>date(a.allocated_at)))||
      sorted.filter(x=>!x.ended_at||x.outcome==='delivered').length>1)
  }),...allocations.filter(a=>{
    const u=get('suspended_package_units',a.unit_id)
    const c=get('suspended_contributions',u?.contribution_id)
    const item=get('reservation_items',a.reservation_item_id)
    const events=askEvents.get(c?.id)??[]
    return !u||!c||!item||item.kind!=='suspended'||a.package_id!==item.package_id||a.package_id!==u.package_id||
      a.package_id!==c.package_id||date(c.created_at)>date(a.allocated_at)||
      !events.some(e=>['published','republished'].includes(e.event_kind)&&(!e.unit_id||e.unit_id===u.id)&&date(e.occurred_at)<=date(a.allocated_at))
  })],{units:t.suspended_package_units.length,allocations:allocations.length},'Birimin işlem geçmişi ve aktarım olaylarını doğrula.')
const republished=t.suspended_package_events.filter(e=>e.event_kind==='republished')
test('A05','Yeniden yayın tek ödeme','Gelmedi sonrası uygun pencere/kanıt ve tek katkı ödemesi',
  republished.filter(e=>{
    const a=get('suspended_package_allocations',e.allocation_id)
    const w=get('pickup_windows',e.pickup_window_id)
    return !a||a.outcome!=='no_show'||date(a.ended_at)>date(e.evaluated_at)||e.food_safe!==true||e.available!==true||
      !w||date(w.ends_at)<=date(e.occurred_at)||(contributionPayments.get(e.contribution_id)??[]).length!==1||
      !(unitHistory.get(e.unit_id)??[]).some(r=>date(r.allocated_at)>date(e.occurred_at))
  }),republished.length,'Önceki tahsis ve orijinal ödeme bağı korunur.')
const volunteerProjection=new Map(derived.volunteers.map(v=>[v.volunteerId,v]))
const donorPayments=group(t.contribution_payment_records.filter(x=>x.status==='simulated_paid'),x=>get('suspended_contributions',x.contribution_id)?.volunteer_id)
const donorClassification=t.volunteers.map(v=>{
  const last=(donorPayments.get(v.id)??[]).map(x=>x.occurred_at).sort().at(-1)
  return {id:v.id,state:!last?'never_contributed':days(cutoff,last)>=90?'inactive':'recent'}
})
test('A06','Gönüllü pasifleşme','Son katkı 90 gün, katkısız ayrı',
  donorClassification.filter(v=>v.state!==volunteerProjection.get(v.id)?.state),count(donorClassification.map(v=>v.state)),
  'Ödeme olayından hesapla.')
notRun('A07','Gerçek eşzamanlı tahsis','İki bağımsız istek/oturum yarışında tek kazanan','Servis henüz çalışır değil; kısmi benzersiz indeks ve veri durumu bu testi ikame etmez.')
const campaigns=identity.campaigns
const audiences=group(t.campaign_audiences,'campaign_id')
const campaignActivities=group(t.campaign_events,'campaign_id')
const availableConsent=group(t.consent_events,'consent_id')
const consentAt=(student,channel,when)=>{
  const parent=t.communication_consents.find(c=>c.student_id===student&&c.channel===channel)
  return (availableConsent.get(parent?.id)??[]).filter(e=>date(e.occurred_at)<=date(when))
    .sort((a,b)=>date(b.occurred_at)-date(a.occurred_at)||b.id.localeCompare(a.id))[0]
}
const campaignEvidence=t.campaign_events.filter(e=>e.kind!=='raw_attribution')
test('P01','Kampanya aralığı ve hedef/izin','Her demo olay kampanya içinde ve etkin izinli hedefe bağlı',
  [...t.campaign_events.filter(e=>{const c=campaigns.get(e.campaign_id);return !c||date(e.occurred_at)<date(c.starts_at)||date(e.occurred_at)>date(c.ends_at)}),
  ...campaignEvidence.filter(e=>!audiences.get(e.campaign_id)?.some(a=>a.student_id===e.student_id&&date(a.selected_at)<=date(e.occurred_at))||
    consentAt(e.student_id,campaigns.get(e.campaign_id)?.channel,e.occurred_at)?.status!=='granted')],
  {audiences:t.campaign_audiences.length,raw:t.campaign_events.length-campaignEvidence.length},'İzin ve hedef zamanını kaydet.')
const moments=Map.groupBy(campaignEvidence,e=>[e.campaign_id,e.student_id].join('|'))
test('P02','Kanal ve olay sırası','E-posta açılma öncesi gönderim; tıklama öncesi erişim; uygulama erişimi öncesi gösterim',
  campaignEvidence.filter(e=>{
    const channel=campaigns.get(e.campaign_id)?.channel
    const prior=(kind)=>moments.get([e.campaign_id,e.student_id].join('|')).some(x=>x.kind===kind&&date(x.occurred_at)<date(e.occurred_at))
    if(channel==='e-posta'&&e.kind==='impression'||channel!=='e-posta'&&['sent','opened'].includes(e.kind))return true
    if(e.kind==='opened')return !prior('sent')
    if(e.kind==='reached')return !prior(channel==='e-posta'?'opened':'impression')
    return e.kind==='clicked'&&!prior('reached')
  }),campaignEvidence.length,'Her kanala uygun temas dizisi ve ilişki anahtarı kullan.')
test('P03','Atıf ve 168 saat','Tek geçerli standart dönüşüm; zaman sırası ve güncel izin kanıtı',
  [...duplicate(t.campaign_attributions,a=>a.reservation_id),...t.campaign_attributions.filter(a=>{
    const r=get('reservations',a.reservation_id), touch=get('campaign_events',a.touch_event_id)
    if(!r||!touch)return true
    const c=campaigns.get(touch.campaign_id)
    return r.kind!=='standard'||r.current_status!=='delivered'||touch.student_id!==r.student_id||
      !['reached','opened','clicked'].includes(touch.kind)||!touch.evidence_ref||
      consentAt(r.student_id,c.channel,touch.occurred_at)?.id!==a.consent_event_id||
      date(r.booked_at)<date(touch.occurred_at)||date(pickup(r))-date(touch.occurred_at)>168*H||
      date(a.attributed_at)<date(pickup(r))||!sales.some(s=>s.id===r.id)
  })],t.campaign_attributions.length,'Atfı kanıta ve son tarihe bağla.')
const salesById=new Map(sales.map(r=>[r.id,r]))
const campaignsByMetrics=t.campaigns.filter(c=>t.campaign_costs.some(m=>m.campaign_id===c.id)).map(c=>{
  const events=campaignActivities.get(c.id)??[]
  const reached=new Set(events.filter(e=>e.kind==='reached').map(e=>e.student_id))
  const conversions=t.campaign_attributions.filter(a=>get('campaign_events',a.touch_event_id)?.campaign_id===c.id).map(a=>salesById.get(a.reservation_id))
  const acquired=new Set(conversions.filter(r=>Math.min(...paidStudents.get(r.student).map(s=>date(s.at)))===date(r.at)).map(r=>r.student))
  const cost=sum(t.campaign_costs.filter(m=>m.campaign_id===c.id),m=>m.amount_kurus)
  const value=sum(conversions,r=>r.gross)
  const converted=new Set(conversions.map(r=>r.student))
  const clicks=sum(events.filter(e=>e.kind==='clicked'),e=>e.count??1)
  const denominator=c.channel==='e-posta'?'sent':'impression'
  const impressions=sum(events.filter(e=>e.kind===denominator),e=>e.count??1)
  return {id:c.id,name:c.name,channel:c.channel,reached:reached.size,converted:converted.size,acquired:acquired.size,cost,value,
    rate:reached.size?converted.size/reached.size:null,cpa:acquired.size?cost/acquired.size:null,roas:cost?value/cost:null,
    ctr:impressions?clicks/impressions:null,ctrDenominator:denominator,roi:null}
})
test('P04','Kampanya analitiği yeniden hesaplama','Dönüşüm, CPA ve ROAS özetle eşleşir; CTR kanal paydası, ROI N/A',
  campaignsByMetrics.filter(c=>{
    const a=derived.analytics.marketing.find(x=>x.campaignId===c.id)
    return !a||a.conversionRate!==c.rate||a.demoCpaKurus!==c.cpa||a.demoRoas!==c.roas||a.incrementalRoi!==null
  }),campaignsByMetrics,'Uygulama CTR gösterim, e-posta tıklama oranı gönderim paydalı olarak etiketlenir.')
test('P05','Aynı zamanlı kampanya olayları','Kişi/kampanya/tür/zaman düzeyinde potansiyel tekrarlar işaretlenir',
  duplicate(campaignEvidence,e=>[e.campaign_id,e.student_id,e.kind,e.occurred_at].join('|')),
  'Bağımsız gösterim/ileti attempt kimliği yok; tekrarın gerçek olay olup olmadığı kanıtlanamıyor.',
  'Aşama 06A dışında, onaylı sonraki veri revizyonunda olay örneği anahtarı üret; ham 69 olaya dokunma.','WARNING')


const replies=group(t.support_messages.filter(m=>m.is_public&&m.actor_kind==='staff'),'ticket_id')
const sEvents=group(t.support_status_events,'ticket_id')
const approvedCommitments=new Map(t.support_sla_commitments.map(c=>[c.ticket_id,c]))
const assignments=group(t.support_assignments,'ticket_id')
const roleCodes=new Map(t.roles.map(r=>[r.id,r.code]))
const supporters=new Set(t.staff_roles.filter(r=>roleCodes.get(r.role_id)==='SUPPORT'&&!r.revoked_at).map(r=>r.staff_id))
const auditedSla=t.support_tickets.filter(x=>approvedCommitments.has(x.id)).map(ti=>{
  const c=approvedCommitments.get(ti.id)
  const first=(replies.get(ti.id)??[]).sort((a,b)=>date(a.occurred_at)-date(b.occurred_at))[0]
  const hours=ti.priority==='urgent'?2:24
  const due=date(ti.opened_at)+hours*H
  return {id:ti.id,priority:ti.priority,storedDue:date(c.first_reply_due_at),due,
    responseHours:first?(date(first.occurred_at)-date(ti.opened_at))/H:null,
    state:first?(date(first.occurred_at)<=due?'on_time':'late'):(date(cutoff)>=due?'overdue_unanswered':'pending')}
})
test('D01','Destek kimliği ve atama','Tam bir ilişki ve varsa ilgili öğrenci/işletme rezervasyonu; demo SUPPORT',
  [...t.support_tickets.filter(x=>{
    const r=get('reservations',x.reservation_id)
    return Boolean(x.student_id)===Boolean(x.volunteer_id)||(x.reservation_id&&(!r||r.student_id!==x.student_id||r.business_id!==x.business_id))
  }),...t.support_assignments.filter(a=>!supporters.has(a.staff_id)||date(a.assigned_at)<date(get('support_tickets',a.ticket_id)?.opened_at))],
  {tickets:t.support_tickets.length,assignments:t.support_assignments.length},'Arşiv ilişki ve vaka kapsamını doğrula.')
const allowedTransitions=new Set(['open>in_progress','open>resolved','in_progress>resolved','resolved>closed','resolved>open','closed>open'])
test('D02','Destek tarihleri ve geçişler','İlk yanıt/çözüm açılıştan sonra, geçerli geçmiş ve nihai durum',
  [...t.support_messages.filter(m=>date(m.occurred_at)<date(get('support_tickets',m.ticket_id)?.opened_at)),
   ...t.support_tickets.filter(x=>{
    const list=[...(sEvents.get(x.id)??[])].sort((a,b)=>date(a.occurred_at)-date(b.occurred_at))
    return list[0]?.status!=='open'||list.at(-1)?.status!==x.current_status||
      list.some((e,i)=>date(e.occurred_at)<date(x.opened_at)||(i>0&&!allowedTransitions.has(list[i-1].status+'>'+e.status)))
   }),...t.satisfaction_responses.filter(r=>r.score<1||r.score>5||!(sEvents.get(r.ticket_id)??[])
      .some(e=>e.status==='resolved'&&date(e.occurred_at)<=date(r.received_at)))],
  {statusEvents:t.support_status_events.length,replies:t.support_messages.length},'Olay zamanlarını ve geçmişi birlikte düzelt.')
test('D03','SLA 2/24 ve yanıtsız vade','Acil 2 saat, normal 24 saat; çözüm hedefi ayrı',
  auditedSla.filter(x=>x.due!==x.storedDue||(x.responseHours!==null&&x.responseHours<0)),
  count(auditedSla.map(x=>x.priority+':'+x.state)),'Vadesi geçip ilk yanıtı olmayanı ayrı ihlal olarak raporla.')
const oldSupport=new Map(derived.analytics.support.map(x=>[x.ticketId,x]))
test('D04','SLA üretim özetindeki yanıtsız sınıflama','Vadesi geçmiş yanıtsızlar N/A ile aynı görünmez',
  auditedSla.filter(x=>x.state==='overdue_unanswered'&&oldSupport.get(x.id)?.atOrBeforeDue===null),
  'Aşama 05 özetinde yanıtsızlar null. Aşama 06 bağımsız kesit, geç kalmış yanıtsızları ayrı sayıyor.',
  'Aşama 07 hedef kabulünde kesim bazlı SLA dört durumu kullan; Aşama 05 arşiv baytlarını koru.','WARNING')
const month=value=>local(value).slice(0,7)
const monthly=Object.entries(Object.fromEntries(Array.from({length:12},(_,i)=>['2026-'+String(i+1).padStart(2,'0'),{}])))
  .map(([key])=>({month:key,standard:current.filter(r=>r.kind==='standard'&&month(r.booked_at)===key).length,
    suspended:current.filter(r=>r.kind==='suspended'&&month(r.booked_at)===key).length,
    enrollment:t.students.filter(s=>month(s.created_at)===key).length,
    support:t.support_tickets.filter(s=>month(s.opened_at)===key).length,
    campaignEvents:t.campaign_events.filter(e=>month(e.occurred_at)===key).length}))
const distRows=new Map([...read('docs/veri-dagilimlari.md').toString().matchAll(/^\| (2026-\d\d) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/gm)].map(m=>[m[1],m.slice(2).map(Number)]))
test('R01','Aylık rapor mutabakatı','Rezervasyon/destek/etkileşim sayıları JSON ile aynı',
  monthly.filter(m=>{
    const r=distRows.get(m.month)
    return !r||r[0]!==m.standard||r[1]!==m.suspended||r[2]!==m.support||
      r[3]!==t.customer_interactions.filter(x=>month(x.occurred_at)===m.month).length
  }).map(m=>m.month),monthly,'Aylık tabloyu mevcut dosyadan güncelle.')
test('R02','Senaryo gerçekçilik işaretleri','Dengesiz dönem ve etki kümeleri görünür',
  ['Yaz dönemi standart yoğunluğu','Kasım/Aralık askıda genişlemesi','İşletme rozet düşüşü'],
  {monthly,distribution},'Alternatif planı mevcut setten ayrı sözleşme olarak sun, geçmiş veri üretimini tekrarlama.','WARNING')
const lifecycle={repeat:studentMetrics.filter(s=>s.frequency>=2).length,active:studentMetrics.filter(s=>s.frequency>0).length,
  inactive:studentMetrics.filter(s=>s.recency>=60).length,neverPaid:studentMetrics.filter(s=>s.frequency===0).length}
const supportClosed=t.support_tickets.filter(x=>['resolved','closed'].includes(x.current_status))
const open=t.support_tickets.length-supportClosed.length
const financeKpis={K01:gross,K02:fee,K03:lifecycle.active,K04:lifecycle.active,K05:sum(delivered,deliveredUnits),
  K06:gross/sales.length,K07:lifecycle.repeat/lifecycle.active,K08:open}
const cancelled=current.filter(r=>r.current_status==='canceled').length
test('E01','AOV ve iptal oranı','Pozitif ücretli işlem paydası ve tüm rezervasyon iptal paydası',
  sales.length>0&&cancelled<=current.length?[]:['denominator'],
  {paidDeliveries:sales.length,aovKurus:gross/sales.length,cancelled,reservations:current.length,cancelRate:cancelled/current.length},
  'Dönem ve tür seçimini etiketle, sıfır paydayı N/A göster.')
test('E02','Sentetik kimlik ve iletişim sınırı','Doğrulanmış test alanı, canlı kimlik sırları yok',
  [...t.volunteers.filter(v=>v.email&&!/@example\.(?:invalid|com|test)$/i.test(v.email)),
    ...tables.flatMap(([,rows])=>rows.filter(r=>Object.keys(r).some(k=>/^(otp_code|password|password_hash|auth_token)$/.test(k))))],
  {synthetic:bundle.metadata.synthetic,volunteers:t.volunteers.length},'Yalnız ayrılmış test alanı ve kurgusal veri kullan.')
const checks = { totals, lifecycle, financeKpis, auditBusiness, monthly, campaignsByMetrics, auditedSla,
  hashes:{fileSha256:sha(read(bundlePath)),logicalFingerprint:fp},counts }

if(process.argv[2]){
  const {runSqlAudit}=await import('./audit-sql.mjs')
  tests.push(...await runSqlAudit(process.argv[2],{t,root,totals}))
}else notRun('B11','PostgreSQL bağımsız doğrulama','Şema tipleri, FK, CHECK ve SQL finans','Yerel PGlite paketi verilmedi.')
if(process.argv[4]){
  const replaySha=sha(readFileSync(process.argv[4]))
  test('B12','İzole seed tekrarı','Yeniden üretim dosyasının SHA-256 özeti aynı',
    replaySha===checks.hashes.fileSha256?[]:['replay'],{hash:replaySha},'Aynı sürüm ve parametreleri tekrarla.')
}else notRun('B12','Yeniden üretilebilirlik','Aynı seed aynı sonuç','İzole tekrar üretim dosyası verilmedi.')
const result={tests,checks,countsByStatus:count(tests.map(x=>x.status))}
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({totals,countsByStatus:result.countsByStatus,nonPassing:tests.filter(r=>r.status!=='PASS').map(r=>[r.id,r.status,r.affected,r.sampleIds])},null,2))
if(tests.some(r=>r.status==='FAIL'))process.exitCode=1

