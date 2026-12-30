
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { localAuthHarness } from './local-auth-harness.mjs'
import { mergeSunumSnapshot,mergeWebFeedback } from '../../server/sunumReads.ts'
import { connectedRead } from '../../server/connectedReads.ts'

const {PGlite}=await import(pathToFileURL(resolve(process.argv[2])).href)
const db=new PGlite()
const archive=execFileSync(process.execPath,['scripts/data/prepare-sunum-archive.mjs'],{encoding:'utf8',maxBuffer:64*1024*1024})
const admin='10000000-0000-4000-8000-000000000001'
const order='10000000-0000-4000-8000-000000000002'
try{
  await db.exec(localAuthHarness)
  await db.exec(`
    create schema crm_private; create schema sonlokma_private;
    create table crm_private.staff_profiles(id uuid,role_code text,active boolean,revised_at timestamptz);
    create table public.business_profiles(id uuid,is_demo boolean);
    create table public.products(id uuid,business_id uuid,is_demo boolean);
    create table public.student_profiles(profile_id uuid,created_at timestamptz);
    create table sonlokma_private.package_shop_keys(shop uuid,catalog_id text);
    create table sonlokma_private.package_product_keys(product uuid,catalog_id text);
    create table sonlokma_private.student_orders(
      id uuid primary key,student_id uuid,business_id uuid,product_id uuid,catalog_shop text,catalog_product text,
      booked_at timestamptz,pickup_at timestamptz,delivered_at timestamptz,canceled_at timestamptz,
      quantity integer,claim_id uuid,is_demo boolean);
    insert into crm_private.staff_profiles values('${admin}','admin',true,now());
    insert into public.student_profiles values('${admin}',now()-interval '1 day');
  `)
  await db.exec(readFileSync('supabase/hosted/20261224041300_sunum_read_bridge.sql','utf8'))
  const {rows:[{count}]}=await db.query('select count(*)::int from crm_private.sonlokma_crm_history')
  assert.equal(count,0)
  await assert.rejects(()=>db.exec(archive),error=>error.code==='22012')
  await db.exec('rollback')
  await db.exec("set sonlokma.approved_archive_sha256='de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49'")
  await db.exec(archive)
  await db.exec(archive)
  const {rows:[{tables:t}]}=await db.query('select tables from crm_private.sonlokma_crm_history')
  const pack=t.source_id_map.find(row=>row.source_entity==='catalog.packages')
  const product=t.packages.find(row=>row.id===pack.target_id)
  const shop=t.source_id_map.find(row=>row.source_entity==='catalog.businesses'&&row.target_id===product.business_id)
  await db.query('insert into public.business_profiles values($1,true)',[product.business_id])
  await db.query('insert into public.products values($1,$2,true)',[product.id,product.business_id])
  await db.query('insert into sonlokma_private.package_product_keys values($1,$2)',[product.id,pack.source_id])
  await db.query('insert into sonlokma_private.package_shop_keys values($1,$2)',[product.business_id,shop.source_id])
  await db.query(`insert into sonlokma_private.student_orders values(
    $1,$2,$3,$4,$5,$6,now()-interval '1 hour',now(),now()-interval '1 minute',null,1,null,true)`,
    [order,admin,product.business_id,product.id,shop.source_id,pack.source_id])
  await db.exec('set role authenticated')
  await assert.rejects(()=>db.query('select public.sonlokma_sunum_snapshot()'),error=>error.code==='42501')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin])
  const {rows:[{snapshot}]}=await db.query('select public.sonlokma_sunum_snapshot() as snapshot')
  assert.notEqual(snapshot.orders[0].student_id,admin)
  const facts=mergeSunumSnapshot(snapshot)
  assert.equal(facts.tables.reservations.length,2501)
  assert.equal(facts.tables.reservation_items.find(row=>row.reservation_id===order).unit_price_kurus,0)
  const originalWebOrder=snapshot.orders[0]
  const storeProof={...originalWebOrder,quoted_total_kurus:333,pickup_confirmed_at:originalWebOrder.delivered_at,
    pickup_simulated:false,store_payment_kurus:333}
  const confirmed=mergeSunumSnapshot({...snapshot,orders:[storeProof]})
  assert.equal(confirmed.tables.reservation_items.find(row=>row.reservation_id===order).unit_price_kurus,333)
  assert.equal(confirmed.tables.payment_records.find(row=>row.reservation_id===order).status,'simulated_paid')
  const legacy=mergeSunumSnapshot({...snapshot,orders:[{...storeProof,pickup_simulated:true}]})
  assert.equal(legacy.tables.reservation_items.find(row=>row.reservation_id===order).delivered_quantity,0)
  assert.equal(legacy.tables.reservations.find(row=>row.id===order).legacy_simulated_delivery_at,originalWebOrder.delivered_at)
  const unpaid=mergeSunumSnapshot({...snapshot,orders:[{...storeProof,store_payment_kurus:null}]})
  assert.equal(unpaid.tables.reservation_items.find(row=>row.reservation_id===order).unit_price_kurus,0)
  assert.equal(unpaid.tables.reservation_items.find(row=>row.reservation_id===order).delivered_quantity,1)
  const actor={id:admin,name:'Yönetici',role:'ADMIN',active:true}
  const simulatedFinance=connectedRead('reservations','reservations/'+order,'GET',new URLSearchParams(),undefined,actor,confirmed).body.finance
  assert.equal(simulatedFinance.gross,333)
  assert.equal(simulatedFinance.commission,50)
  assert.equal(simulatedFinance.share,283)
  for(const area of ['overview','students','businesses','reservations','marketing','support','suspended','analytics']){
    const action=area==='overview'?area:area+'/overview'
    const result=connectedRead(area,action,'GET',new URLSearchParams(),undefined,actor,facts)
    assert.equal(result.status,200,area)
    if(area==='overview')assert.equal(result.body.metrics.find(row=>row.id==='K01').value,19574300)
  }
  assert.throws(()=>mergeSunumSnapshot({...snapshot,orders:[...snapshot.orders,...snapshot.orders]}),/Tekil/)
  assert.equal(mergeSunumSnapshot({...snapshot,orders:[{...snapshot.orders[0],product_code:'unknown'}]}).tables.reservations.length,2500)
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/hosted/20261224041400_sunum_scoped_reads.sql','utf8'))
  const marketing='10000000-0000-4000-8000-000000000003'
  const support=t.support_assignments[0].staff_id
  await db.query("insert into crm_private.staff_profiles values($1,'marketing',true,now()),($2,'support',true,now())",[marketing,support])
  await db.exec('set role anon')
  await assert.rejects(()=>db.query('select public.sonlokma_sunum_marketing_overview()'),error=>error.code==='42501')
  await db.exec('reset role; set role authenticated')
  const identify=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  const scoped=area=>db.query('select public.sonlokma_sunum_scoped_facts($1) as facts',[area])
  await identify(marketing)
  const {rows:[{summary}]}=await db.query('select public.sonlokma_sunum_marketing_overview() as summary')
  assert.equal(summary.from,'2026-10-01')
  assert.ok(!Object.hasOwn(summary,'tables'))
  const {rows:[{facts:campaignFacts}]}=await scoped('marketing')
  assert.equal(campaignFacts.tables.students.length,0)
  assert.equal(campaignFacts.tables.campaigns.length,0)
  await assert.rejects(()=>scoped('support'),error=>error.code==='42501')
  await assert.rejects(()=>db.query('select public.sonlokma_sunum_snapshot()'),error=>error.code==='42501')
  await identify(support)
  const {rows:[{facts:queue}]}=await scoped('support')
  assert.ok(queue.tables.support_tickets.length>0&&queue.tables.support_tickets.length<t.support_tickets.length)
  assert.ok(queue.tables.support_assignments.every(row=>row.staff_id===support))
  assert.equal(queue.tables.students.length,0)
  assert.equal(queue.tables.payment_records.length,0)
  assert.equal(queue.tables.support_messages.length,0)
  await assert.rejects(()=>scoped('marketing'),error=>error.code==='42501')
  await assert.rejects(()=>db.query('select public.sonlokma_sunum_marketing_overview()'),error=>error.code==='42501')
  console.log('PASS · Sunum rol projeksiyonları ve çapraz rol retleri')
  await db.exec(`reset role;
    alter table crm_private.staff_profiles add primary key(id);
    alter table auth.users add column email_confirmed_at timestamptz default now(),
      add column is_anonymous boolean default false, add column deleted_at timestamptz,
      add column banned_until timestamptz;
    create table public.profiles(id uuid);
  `)
  await db.query('insert into auth.users(id) values ($1),($2)',[marketing,support])
  await db.exec(readFileSync('supabase/hosted/20261224041500_sunum_presentation_assignments.sql','utf8'))
  const {rows:[{unchanged}]}=await db.query('select tables=$1::jsonb as unchanged from crm_private.sonlokma_crm_history',[JSON.stringify(t)])
  assert.ok(unchanged)
  await db.exec('set role authenticated')
  await identify(marketing)
  const {rows:[{facts:mappedCampaigns}]}=await scoped('marketing')
  assert.equal(mappedCampaigns.tables.campaigns.length,8)
  assert.ok(mappedCampaigns.tables.campaigns.every(row=>row.owner_staff_id===marketing))
  assert.deepEqual(mappedCampaigns.tables.students,[])
  await assert.rejects(()=>scoped('support'),error=>error.code==='42501')
  await identify(support)
  const {rows:[{facts:mappedQueue}]}=await scoped('support')
  assert.equal(mappedQueue.tables.support_tickets.length,200)
  assert.ok(mappedQueue.tables.support_assignments.every(row=>row.staff_id===support))
  assert.ok(mappedQueue.tables.reservations.length>0)
  assert.ok(mappedQueue.tables.reservations.every(row=>mappedQueue.tables.support_tickets.some(ticket=>ticket.reservation_id===row.id)))
  assert.deepEqual(mappedQueue.tables.payment_records,[])
  await assert.rejects(()=>db.query('select * from crm_private.sunum_presentation_assignments'),error=>error.code==='42501')
  console.log('PASS · Sunum eşleştirmeleri, arşiv değişmezliği ve sınırlı rezervasyon bağı')
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/hosted/20261224041600_sunum_support_reply_timing.sql','utf8'))
  await db.exec('set role authenticated')
  await identify(support)
  const {rows:[{facts:timedQueue}]}=await scoped('support')
  assert.ok(timedQueue.tables.support_first_replies.length>0)
  assert.ok(timedQueue.tables.support_first_replies.every(row=>Object.keys(row).sort().join(',')==='occurred_at,ticket_id'&&
    timedQueue.tables.support_tickets.some(ticket=>ticket.id===row.ticket_id)))
  assert.deepEqual(timedQueue.tables.support_messages,[])
  const supportActor={id:support,role:'SUPPORT',name:'Müşteri Hizmetleri',active:true}
  for(const [scopedFacts,coverage] of [[mappedQueue,false],[timedQueue,true]]){
    const overview=connectedRead('support','support/overview','GET',new URLSearchParams(),undefined,supportActor,
      {...scopedFacts,supportReplyEvidence:coverage})
    assert.equal(overview.status,200)
    const median=overview.body.metrics.find(row=>row.label==='Medyan ilk yanıt').value
    assert.equal(coverage?typeof median:median,coverage?'number':null)
  }
  console.log('PASS · Kapsamlı ilk yanıt zamanları, SLA ve eksik kanıt')
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/hosted/20261224041700_sunum_campaign_performance.sql','utf8'))
  await db.exec('set role authenticated')
  await identify(marketing)
  const performance=()=>db.query('select public.sonlokma_sunum_campaign_performance() as campaigns')
  const {rows:[{campaigns:performanceRows}]}=await performance()
  assert.equal(performanceRows.length,8)
  for(const row of performanceRows){
    assert.deepEqual(Object.keys(row).sort(),['clicks','converted','endsAt','exposures','id','reached','startsAt'])
    if(row.converted!==null)assert.ok(row.converted>=5&&row.reached-row.converted>=5)
  }
  const marketingActor={id:marketing,role:'MARKETING',name:'Pazarlama',active:true}
  const marketingFacts={...mappedCampaigns,campaignPerformance:performanceRows}
  const marketingOverview=connectedRead('marketing','marketing/overview','GET',new URLSearchParams(),undefined,marketingActor,marketingFacts)
  assert.equal(marketingOverview.status,200)
  assert.equal(marketingOverview.body.rows.length,8)
  const campaign=marketingOverview.body.rows[0]
  const details=connectedRead('marketing','marketing/campaigns/'+campaign.id,'GET',
    new URLSearchParams(),undefined,marketingActor,marketingFacts)
  assert.equal(details.status,200)
  assert.equal(details.body.finance,undefined)
  const restricted=connectedRead('marketing','marketing/campaigns/'+campaign.id,'GET',
    new URLSearchParams({preset:'custom',from:campaign.from,to:campaign.from}),undefined,marketingActor,marketingFacts)
  assert.equal(restricted.status,200)
  assert.equal(restricted.body.rate,null)
  const ticket=timedQueue.tables.support_tickets[0]
  const ticketDetails=connectedRead('support','support/tickets/'+ticket.id,'GET',new URLSearchParams(),undefined,supportActor,
    {...timedQueue,supportReplyEvidence:true})
  assert.equal(ticketDetails.status,200)
  assert.deepEqual(ticketDetails.body.messages,[])
  assert.equal(connectedRead('support','support/tickets/'+admin,'GET',new URLSearchParams(),undefined,supportActor,timedQueue).status,404)
  await identify(support)
  await assert.rejects(performance,error=>error.code==='42501')
  await identify(admin)
  await assert.rejects(performance,error=>error.code==='42501')
  console.log('PASS · Kampanya için toplu kanıt ve rol sınırları')
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/hosted/20261224041800_sunum_marketing_module_summaries.sql','utf8'))
  await db.exec('set role authenticated')
  const moduleSummary=area=>db.query('select public.sonlokma_sunum_marketing_module($1) as summary',[area])
  await assert.rejects(()=>moduleSummary('students'),error=>error.code==='42501')
  await identify(marketing)
  assert.deepEqual((await performance()).rows[0].campaigns,performanceRows)
  for(const area of ['students','businesses','reservations','suspended','analytics']){
    const {rows:[{summary}]}=await moduleSummary(area)
    assert.equal(summary.blocks.length,2,area)
    assert.ok(summary.blocks.some(block=>block.rows.length>0),area)
    assert.ok(summary.blocks.every(block=>block.rows.every(row=>row.value>=5&&Object.keys(row).sort().join(',')==='label,value')),area)
  }
  await assert.rejects(()=>moduleSummary('support'),error=>error.code==='42501')
  await identify(support)
  await assert.rejects(()=>moduleSummary('analytics'),error=>error.code==='42501')
  const {rows:[{facts:protectedQueue}]}=await scoped('support')
  assert.equal(protectedQueue.tables.support_tickets.length,200)
  assert.equal(protectedQueue.tables.support_first_replies.length,126)
  console.log('PASS · Beş anonim modül, değişmeyen kampanya göstergeleri ve destek kapsamı')
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/hosted/20261224041900_sunum_marketing_overview_timing.sql','utf8'))
  await db.exec('set role authenticated')
  await identify(marketing)
  const start=globalThis.performance.now()
  const {rows:[{summary:optimized}]}=await db.query('select public.sonlokma_sunum_marketing_overview() as summary')
  assert.deepEqual(optimized,summary)
  assert.equal(marketingOverview.body.metrics.find(row=>row.label==='Dönüşümü ölçülebilen kampanya').value,
    marketingOverview.body.rows.filter(row=>row.rate!==null).length)
  console.log('PASS · Genel Bakış aynı yanıtı döndürüyor · '+Math.round(globalThis.performance.now()-start)+' ms yerel')
  // Exercise the proposed hosted package against the existing archive and minimal web fixtures.
  await db.exec(`reset role;
    alter table public.student_profiles add column verification_status text default 'not_submitted';
    create table public.verification_requests(id uuid,student_id uuid,student_status text,created_at timestamptz,reviewed_at timestamptz);
    create table public.inventory(id uuid,pickup_starts_at timestamptz,pickup_ends_at timestamptz);
    alter table sonlokma_private.student_orders add column inventory_id uuid,
      add column unit_price_kurus int, add column net_kurus bigint;
    create table sonlokma_private.donation_test_students(student_id uuid primary key);
    create table sonlokma_private.donation_test_slots(inventory_id uuid primary key,catalog_product text);
    create table sonlokma_private.donors(id uuid,verified_at timestamptz,is_demo boolean);
    create table sonlokma_private.donations(id uuid,donor_id uuid,product_id uuid,business_id uuid,inventory_id uuid,
      catalog_product text,catalog_shop text,quantity int,total_kurus bigint,booked_at timestamptz,pickup_at timestamptz,is_demo boolean,status text);
    create table sonlokma_private.donation_claims(id uuid,donation_id uuid,unit_no int,student_id uuid,
      claimed_at timestamptz,pickup_at timestamptz,delivered_at timestamptz);
    create table sonlokma_private.student_rewards(student uuid,tier int);
    create table sonlokma_private.reward_levels(tier int,badge text);
    create function sonlokma_private.is_approved_business(uuid) returns boolean language sql as 'select true';
  `)
  const webPackage=readFileSync('supabase/hosted/20261224042000_sunum_web_prototype_reads.sql','utf8')
  const baselineDonation=webPackage.match(/\$previous\$([\s\S]*?)\$previous\$/)[1]
  await db.exec(`create function public.student_donation_v1(selection uuid default null,pickup timestamptz default null)
    returns jsonb language plpgsql security definer set search_path='' as $$${baselineDonation}$$`)
  const student='10000000-0000-4000-8000-000000000010', newStudent='10000000-0000-4000-8000-000000000011'
  const webOrder='10000000-0000-4000-8000-000000000012',slot='10000000-0000-4000-8000-000000000013'
  const donor='10000000-0000-4000-8000-000000000014',gift='10000000-0000-4000-8000-000000000015'
  const claim='10000000-0000-4000-8000-000000000016'
  await db.query('insert into auth.users(id) values ($1),($2)',[student,newStudent])
  await db.query("insert into public.student_profiles values($1,now()-interval '2 days','approved'),($2,now()-interval '1 day','pending')",[student,newStudent])
  await db.query('insert into sonlokma_private.donation_test_students values ($1),($2)',[student,newStudent])
  await db.query("insert into public.inventory values ($1,now(),now()+interval '2 days')",[slot])
  await db.query('insert into sonlokma_private.donation_test_slots values ($1,$2)',[slot,pack.source_id])
  await db.query(`insert into sonlokma_private.student_orders values(
    $1,$2,$3,$4,$5,$6,now()-interval '2 hours',now(),now()-interval '1 hour',null,1,null,false,$7,7500,7500)`,
    [webOrder,student,product.business_id,product.id,shop.source_id,pack.source_id,slot])
  await db.query("insert into sonlokma_private.donors values($1,now()-interval '3 hours',true)",[donor])
  await db.query(`insert into sonlokma_private.donations values(
    $1,$2,$3,$4,$5,$6,$7,2,15000,now()-interval '2 hours',now()+interval '1 day',true,'simulated')`,
    [gift,donor,product.id,product.business_id,slot,pack.source_id,shop.source_id])
  await db.query("insert into sonlokma_private.donation_claims values($1,$2,1,$3,now()-interval '1 hour',now(),null)",[claim,gift,student])
  await db.query("insert into sonlokma_private.reward_levels values(1,'dayanisma-dostu')")
  await db.query('insert into sonlokma_private.student_rewards values($1,1),($2,1)',[student,newStudent])
  await db.exec(webPackage)
  await db.exec('set role authenticated')
  await identify(newStudent)
  const donationList=()=>db.query('select public.student_donation_v1() as result')
  assert.equal((await donationList()).rows[0].result.status,'restricted')
  await identify(student)
  const offers=(await donationList()).rows[0].result
  assert.equal(offers.status,'list')
  assert.equal(offers.items.find(item=>item.id===gift).priceKurus,0)
  const readWeb=()=>db.query('select public.sonlokma_sunum_snapshot() as snapshot')
  await assert.rejects(readWeb,error=>error.code==='42501')
  await identify(marketing)
  const webMonth=(await db.query('select public.sonlokma_sunum_marketing_web_month() as month')).rows[0].month
  assert.equal(webMonth.bookings,null)
  await assert.rejects(readWeb,error=>error.code==='42501')
  await identify(admin)
  const revised=(await readWeb()).rows[0].snapshot
  assert.deepEqual(revised.tables,t)
  assert.equal(revised.webStudents.length,2)
  assert.ok(revised.webStudents.every(row=>row.id!==student&&row.id!==newStudent))
  const web=mergeSunumSnapshot(revised)
  assert.equal(web.tables.reservations.length,2503)
  const newRow=web.tables.reservations.find(row=>row.id===webOrder)
  assert.equal(newRow.quoted_total_kurus,7500)
  assert.equal(web.tables.reservation_items.find(row=>row.reservation_id===webOrder).unit_price_kurus,0)
  assert.equal(web.tables.suspended_package_allocations.find(row=>row.id===claim).reservation_item_id,claim)
  assert.equal(web.tables.student_verification_events.filter(row=>row.origin==='website_prototype'&&row.status==='pending').length,1)
  assert.equal(connectedRead('overview','overview','GET',new URLSearchParams(),undefined,actor,web).body.metrics.find(row=>row.id==='K01').value,19574300)
  assert.equal(connectedRead('reservations','reservations/'+webOrder,'GET',new URLSearchParams(),undefined,actor,web).body.finance,undefined)
  assert.throws(()=>mergeSunumSnapshot({...revised,webClaims:[...revised.webClaims,...revised.webClaims]}),/tekil/)
  await db.exec('reset role')
  await db.query('update sonlokma_private.student_orders set claim_id=$1,delivered_at=null,unit_price_kurus=0,net_kurus=0 where id=$2',[claim,webOrder])
  const linkedWeb=mergeSunumSnapshot((await readWeb()).rows[0].snapshot)
  assert.equal(linkedWeb.tables.reservations.length,2502)
  assert.equal(linkedWeb.tables.suspended_package_allocations.find(row=>row.id===claim).reservation_item_id,webOrder)
  console.log('PASS · Web öğrenci, katalog, fiyat/gelir ayrımı, askıda uygunluğu ve tekil talep bağlantısı')
  await db.exec(`create table sonlokma_private.review_signals(business_id uuid,review_id uuid,occurred_at timestamptz,
    revision bigint,permitted boolean,sentiment text,topics jsonb,primary key(business_id,review_id))`)
  const reviewSource=readFileSync('sonlokma-web-main/supabase/migrations/20261216090000_review_analysis.sql','utf8')
  await db.exec(reviewSource.slice(reviewSource.indexOf('create function public.record_review_signal_v1'),reviewSource.indexOf('revoke all on function public.record_review_signal_v1')))
  await db.query("update sonlokma_private.student_orders set delivered_at=now()-interval '10 minutes' where id=$1",[webOrder])
  await db.exec(readFileSync('supabase/hosted/20261224042100_sunum_web_order_feedback.sql','utf8'))
  await db.exec('set role authenticated')
  const submit=async(action,value)=>(await db.query('select public.sonlokma_prototype_order_feedback($1,$2,$3) as result',
    [webOrder,action,value])).rows[0].result
  await identify(newStudent)
  await assert.rejects(()=>submit('support','reservation_question'),error=>error.code==='42501')
  await identify(student)
  await assert.rejects(()=>submit('support','arbitrary text'),error=>error.code==='22023')
  assert.equal((await submit('support','reservation_question')).status,'created')
  assert.equal((await submit('support','late_pickup')).status,'exists')
  assert.equal((await submit('review','positive')).status,'created')
  assert.equal((await submit('review','negative')).status,'exists')
  const feedback=async()=>(await db.query('select public.sonlokma_sunum_web_feedback() as result')).rows[0].result
  await identify(marketing)
  await assert.rejects(feedback,error=>error.code==='42501')
  await identify(support)
  const queueFeedback=await feedback()
  assert.equal(queueFeedback.cases.length,1)
  assert.deepEqual(queueFeedback.reviews,[])
  assert.ok(!Object.hasOwn(queueFeedback.cases[0],'student_id'))
  const projectedQueue=mergeWebFeedback(timedQueue,queueFeedback,'SUPPORT')
  assert.equal(projectedQueue.tables.support_tickets.length,201)
  assert.equal(projectedQueue.tables.support_tickets.at(-1).reservation_id,webOrder)
  await identify(admin)
  const feedbackFacts=mergeWebFeedback(mergeSunumSnapshot((await readWeb()).rows[0].snapshot),await feedback(),'ADMIN')
  const businessProfile=connectedRead('businesses','businesses/'+product.business_id,'GET',new URLSearchParams(),undefined,actor,feedbackFacts)
  assert.deepEqual(businessProfile.body.webReviews,{positive:1,neutral:0,negative:0})
  console.log('PASS · Web destek ve anonim değerlendirmede yetki, tekillik ve CRM bağlantısı')
  await db.exec('reset role; create role service_role nologin; alter table auth.users add column email text; alter table sonlokma_private.donations add primary key(id)')
  await db.query("update auth.users set email='ogrenci-01@sonlokma-sunum.invalid' where id=$1",[student])
  await db.query("update auth.users set email='ogrenci-02@sonlokma-sunum.invalid' where id=$1",[newStudent])
  await db.query("update public.student_profiles set verification_status='approved' where profile_id=$1",[newStudent])
  const ordinary='10000000-0000-4000-8000-000000000017'
  await db.query("insert into auth.users(id,email) values($1,'other@example.invalid')",[ordinary])
  await db.query("insert into public.student_profiles values($1,now()-interval '1 day','approved')",[ordinary])
  await db.query("insert into sonlokma_private.student_rewards values($1,1)",[ordinary])
  await db.query("delete from sonlokma_private.student_rewards where student in ($1,$2)",[student,newStudent])
  await db.exec(readFileSync('supabase/hosted/20261224042200_sunum_isolated_askida_test.sql','utf8'))
  await db.query('insert into sonlokma_private.sunum_isolated_donation(donation_id) values($1)',[gift])
  await db.exec('set role authenticated')
  await identify(ordinary)
  assert.deepEqual((await donationList()).rows[0].result.items,[])
  assert.equal((await db.query("select public.student_donation_v1($1,date_trunc('minute',now()+interval '1 hour')) as result",[gift])).rows[0].result.status,'unavailable')
  for(const id of [student,newStudent]){
    await identify(id)
    assert.equal((await donationList()).rows[0].result.items[0].id,gift)
  }
  console.log('PASS · İzole askıda liste ve doğrudan ayırtma engeli, kuponsuz test yetkisi')
  console.log('PASS · Arşiv onay kapısı ve tekrar, mevcut personel yetkisi, sekiz ADMIN okuması, kimlik gizleme ve kanıtsız tutarın finans dışında kalması')
}finally{
  await db.close()
}
