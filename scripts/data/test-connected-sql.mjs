
import assert from 'node:assert/strict'
import { connectedRead,marketingOverview } from '../../server/connectedReads.ts'

export async function verifyEmptyProjection(db) {
  await db.exec('begin')
  try {
    await db.exec(`insert into auth.users values('60000000-0000-4000-8000-000000000008');
      insert into crm.roles(code,label) values('ADMIN','Embedded fixture');
      insert into crm.staff_profiles(auth_user_id,display_name)
        values('60000000-0000-4000-8000-000000000008','Embedded fixture');
      insert into crm.staff_roles(staff_id,role_id) select p.id,r.id from crm.staff_profiles p cross join crm.roles r;
      select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000008',true);
      set local role authenticated;`)
    const row=(await db.query('select public.sonlokma_overview_facts() as facts')).rows[0].facts
    assert.ok(Math.abs(Date.parse(row.asOf)-Date.now())<120000)
    assert.ok(Object.values(row.tables).every(Array.isArray))
    assert.deepEqual(row.tables.reservations,[])
  } finally {
    await db.exec('rollback')
  }
  console.log('PASS · ADMIN boş projeksiyon ve veritabanı saati, doğrulama kaydının rollback işlemi')
}

export async function verifyConnectedSql(db) {
  const scalar = async (sql, params = []) => Object.values((await db.query(sql,params)).rows[0] ?? {})[0]
  const ids = {
    admin: '60000000-0000-4000-8000-000000000001',
    support: '60000000-0000-4000-8000-000000000002',
    marketing: '60000000-0000-4000-8000-000000000003',
    outsider: '60000000-0000-4000-8000-000000000004',
    request: '60000000-0000-4000-8000-000000000005',
    assignment: '60000000-0000-4000-8000-000000000006',
    student: '60000000-0000-4000-8000-000000000007',
  }
  for (const key of ['admin','support','marketing','outsider']) await db.query('insert into auth.users values($1)',[ids[key]])
  const findStaff = role => scalar(`select p.id from crm.staff_profiles p
    join crm.staff_roles m on m.staff_id=p.id join crm.roles r on r.id=m.role_id
    where r.code=$1 and p.active and m.effective_at<=now() order by p.id limit 1`,[role])
  const support = await findStaff('SUPPORT')
  const marketing = await findStaff('MARKETING')
  for (const [profile,user] of [[await findStaff('ADMIN'),ids.admin],[support,ids.support],[marketing,ids.marketing]]) {
    assert.ok(profile)
    await db.query('update crm.staff_profiles set auth_user_id=$1 where id=$2',[user,profile])
  }
  const ticket = await scalar(`select a.ticket_id from crm.support_assignments a join crm.support_tickets t on t.id=a.ticket_id
    where a.staff_id=$1 and a.ended_at is null and t.current_status in ('open','in_progress') limit 1`,[support])
  const outside = await scalar(`select id from crm.support_tickets t
    where not exists(select 1 from crm.support_assignments a where a.ticket_id=t.id and a.staff_id=$1 and a.ended_at is null)
    limit 1`,[support])
  assert.ok(ticket && outside)
  const admin=await findStaff('ADMIN')
  const as = async (user, fn, role = 'authenticated') => {
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user])
    await db.exec('set role '+role)
    try { await fn() } finally { await db.exec('reset role') }
  }
  const rejected = async (run, code='42501') => assert.rejects(run,error=>error.code===code)
  await as('',async()=>rejected(()=>scalar('select public.sonlokma_staff_session()')),'anon')
  await as(ids.outsider,async()=>{
    assert.equal(await scalar('select public.sonlokma_staff_session()'), null)
    await rejected(()=>scalar('select public.sonlokma_support_case($1)',[ticket]))
  })
  await as(ids.marketing,async()=>{
    assert.equal((await scalar('select public.sonlokma_staff_session()')).role,'MARKETING')
    await rejected(()=>scalar('select public.sonlokma_overview_facts()'))
    await rejected(()=>scalar("select public.sonlokma_staff_access($1,'ADMIN',true,'Test self')",[marketing]))
    for(const statement of ['select * from crm.payment_records','insert into crm.audit_logs default values',
      'update crm.audit_logs set action=action','delete from crm.audit_logs','select crm.reserve_suspended(null,null)']) {
      await rejected(()=>db.exec(statement))
    }
    await rejected(()=>scalar("select public.sonlokma_module_facts('analytics')"))
    await rejected(()=>scalar('select public.sonlokma_marketing_overview()'),'22023')
  })
  await db.query("select set_config('sonlokma.isolated_test','on',false)")
  const moduleFacts=area=>scalar('select public.sonlokma_module_facts($1)',[area])
  const draftId='60000000-0000-4000-8000-000000000009'
  await as(ids.marketing,async()=>{
    const facts=await moduleFacts('marketing')
    assert.equal(facts.tables.campaign_audiences.length,0)
    assert.equal(facts.tables.students.length,0)
    const aggregate=marketingOverview(await scalar('select public.sonlokma_marketing_overview()'))
    assert.deepEqual(aggregate.metrics.map(row=>row.id),['K03','K04','K07'])
    const from=new Date(Date.now()+86400000*3).toISOString().slice(0,10)
    const id=draftId
    const plan={name:'Kampanya SQL testi',channel:'uygulama',goal:'İlk sipariş',type:'Edinim',from,to:from,budget:'100',
      message:'İzole test taslağı',promotion:'',rules:{life:''}}
    const draft=()=>scalar("select public.sonlokma_campaign_operation($1,'create',null,$2)",[id,{plan}])
    assert.equal(await draft(),id)
    assert.equal(await draft(),id)
    await rejected(()=>scalar("select public.sonlokma_campaign_operation($1,'approve',1,$2)",[id,{reason:'Yetkisiz karar'}]))
    const linked=await moduleFacts('marketing')
    const result=connectedRead('marketing','marketing/campaigns/'+id,'GET',new URLSearchParams(),undefined,
      {id:marketing,name:'Test',active:true,role:'MARKETING'},linked)
    assert.equal(result.status,200)
    assert.equal(result.body.version,1)
    assert.equal(result.body.audience,null)
    assert.equal(await scalar("select public.sonlokma_campaign_operation($1,'submit',1,$2)",[id,{}]),id)
  })
  await as(ids.admin,async()=>{
    const approve=()=>scalar("select public.sonlokma_campaign_operation($1,'approve',2,$2)",[draftId,{reason:'İzole yönetici kararı'}])
    assert.equal(await approve(),draftId)
    assert.equal(await approve(),draftId)
    const actor={id:admin,name:'Test',active:true,role:'ADMIN'}
    const pairs=[['overview','overview'],['students','students'],['businesses','businesses'],['reservations','reservations'],
      ['support','support/tickets'],['suspended','suspended/overview'],['marketing','marketing/overview'],
      ['analytics','analytics/overview'],['analytics','analytics/predictions/demand'],['analytics','analytics/olap/metadata'],
      ['analytics','analytics/scenarios/templates']]
    const snapshots=new Map()
    for(const [area,path] of pairs){
      if(!snapshots.has(area))snapshots.set(area,await moduleFacts(area))
      const result=connectedRead(area,path,'GET',new URLSearchParams(),undefined,actor,snapshots.get(area))
      assert.equal(result.status,200,path)
      if(area==='overview'){
        assert.equal(result.body.metrics.find(row=>row.id==='K01').value,19574300)
        const withoutProof=connectedRead(area,path,'GET',new URLSearchParams(),undefined,actor,{...snapshots.get(area),synthetic:false})
        assert.equal(withoutProof.body.metrics.find(row=>row.id==='K01').value,0)
      }
    }
  })
  await as(ids.support,async()=>{
    assert.equal((await scalar('select public.sonlokma_staff_session()')).role,'SUPPORT')
    assert.equal(await scalar('select public.sonlokma_support_case($1)',[outside]),null)
    assert.equal((await scalar('select public.sonlokma_support_case($1)',[ticket])).id,ticket)
    const facts=await moduleFacts('support')
    assert.ok(facts.tables.support_tickets.some(row=>row.id===ticket))
    assert.ok(!facts.tables.support_tickets.some(row=>row.id===outside))
    assert.ok(facts.tables.reservation_items.every(row=>!Object.hasOwn(row,'unit_price_kurus')))
    const actor={id:support,name:'Test',active:true,role:'SUPPORT'}
    const overview=connectedRead('overview','overview','GET',new URLSearchParams(),undefined,actor,await moduleFacts('overview'))
    assert.equal(overview.status,200)
    assert.ok(overview.body.metrics.every(row=>row.unit!=='money'))
    const reply=()=>scalar("select public.sonlokma_support_reply($1,$2,'Sentetik test yanıtı')",[ticket,ids.request])
    assert.equal(await reply(),ids.request)
    assert.equal(await reply(),ids.request)
    await rejected(()=>scalar("select public.sonlokma_support_reply($1,$2,'Değiştirilen istek')",[ticket,ids.request]),'22023')
  })
  assert.equal(await scalar('select count(*)::int from crm.audit_logs where request_id=$1',[ids.request]),1)
  const student=await scalar('select id from crm.students where archived_at is null limit 1')
  const complaint=await scalar(`insert into crm.support_tickets(student_id,business_id,reservation_id,category,priority,opened_at,current_status)
    select student_id,business_id,id,'missing_item','normal',now(),'open' from crm.reservations r
    where r.kind='standard' and r.current_status='delivered' and not exists(
      select 1 from crm.support_tickets t where t.reservation_id=r.id) limit 1 returning id`)
  assert.ok(complaint)
  await db.query(`insert into crm.payment_records(reservation_id,business_id,amount_kurus,status,mode,external_reference,occurred_at)
    select r.id,r.business_id,sum(i.unit_price_kurus*i.ordered_quantity),'paid','live','embedded-compensation-test',now()
      from crm.support_tickets t join crm.reservations r on r.id=t.reservation_id join crm.reservation_items i on i.reservation_id=r.id
      where t.id=$1 group by r.id,r.business_id`,[complaint])
  await as(ids.admin,async()=>{
    await rejected(()=>scalar('select public.sonlokma_overview_facts()'),'22023')
    const archive=()=>scalar("select public.sonlokma_archive_student($1,'Arşiv testi')",[student])
    assert.equal(await archive(),student)
    assert.equal(await archive(),student)
    const assign=()=>scalar("select public.sonlokma_assign_support($1,$2,$3,'Atama testi')",[ticket,support,ids.assignment])
    assert.equal(await assign(),ids.assignment)
    assert.equal(await assign(),ids.assignment)
    const service=(action,decision,key)=>scalar('select public.sonlokma_support_operation($1,$2,$3,$4,$5)',
      [complaint,'60000000-0000-4000-8000-0000000000'+key,action,decision,'İzole operasyon kanıtı'])
    await service('review','verified','11')
    await service('review','verified','11')
    await rejected(()=>service('review','verified','12'),'23514')
    await service('propose',null,'13')
    await rejected(()=>service('propose',null,'14'),'23505')
    await service('decide','approved','15')
    await service('transition','in_progress','16')
    await rejected(()=>service('transition','closed','17'),'23514')
    await scalar("select public.sonlokma_staff_access($1,'MARKETING',false,'Geçici erişim testi')",[support])
  })
  assert.equal(await scalar(`select count(*)::int from crm.business_trust_events e
    join crm.complaint_reviews r on r.id=e.complaint_review_id where r.ticket_id=$1`,[complaint]),1)
  await as(ids.support,async()=>{
    assert.equal(await scalar('select public.sonlokma_staff_session()'),null)
    await rejected(()=>scalar('select public.sonlokma_support_case($1)',[ticket]))
  })
  await as(ids.admin,async()=>{
    await scalar("select public.sonlokma_staff_access($1,'MARKETING',true,'Rol değişimi testi')",[support])
  })
  await as(ids.support,async()=>{
    assert.equal((await scalar('select public.sonlokma_staff_session()')).role,'MARKETING')
    await rejected(()=>scalar('select public.sonlokma_support_case($1)',[ticket]))
  })
  await db.query('insert into auth.users values($1)',[ids.student])
  const eligible=await scalar(`select r.student_id from crm.reservations r
    join crm.students s on s.id=r.student_id join crm.reservation_items i on i.reservation_id=r.id
    where r.current_status='delivered' and s.account_status='active' and s.archived_at is null
    group by r.student_id having sum(i.delivered_quantity)>=8 limit 1`)
  assert.ok(eligible)
  await db.query('update crm.students set auth_user_id=$1 where id=$2',[ids.student,eligible])
  await db.query("insert into crm.student_verification_events(student_id,status,occurred_at) values($1,'verified',now())",[eligible])
  const unit=await scalar(`with pack as (select id,business_id from crm.packages limit 1),
    pickup as (insert into crm.pickup_windows(business_id,starts_at,ends_at,verified_at)
      select business_id,now(),now()+interval '2 hours',now() from pack returning id),
    contribution as (insert into crm.suspended_contributions(volunteer_id,package_id,created_at,unit_contribution_kurus,mode)
      select (select id from crm.volunteers limit 1),id,now(),9000,'live' from pack returning id,package_id),
    payment as (insert into crm.contribution_payment_records(contribution_id,amount_kurus,status,mode,external_reference,occurred_at)
      select id,9000,'paid','live','embedded-test-proof',now() from contribution),
    unit as (insert into crm.suspended_package_units(contribution_id,package_id,ordinal,pickup_window_id,state)
      select id,package_id,1,(select id from pickup),'pending' from contribution returning id)
    select id from unit`)
  const pickup=await scalar('select pickup_window_id from crm.suspended_package_units where id=$1',[unit])
  const publish=(key)=>scalar("select public.sonlokma_publish_suspended($1,$2,$3,'İzole gıda güvenliği ve müsaitlik',true,true)",
    [unit,pickup,'60000000-0000-4000-8000-0000000000'+key])
  await as(ids.admin,async()=>{await publish('20');await publish('20')})
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids.student])
  const allocation=await scalar("select crm.reserve_suspended($1,'embedded-unit-test')",[unit])
  assert.ok(allocation)
  assert.equal(await scalar("select crm.reserve_suspended($1,'embedded-unit-test')",[unit]),allocation)
  await rejected(()=>scalar("select crm.reserve_suspended($1,'embedded-unit-repeat')",[unit]),'23514')
  assert.equal(await scalar(`select i.unit_price_kurus::int from crm.suspended_package_allocations a
    join crm.reservation_items i on i.id=a.reservation_item_id where a.id=$1`,[allocation]),0)
  await db.query("update crm.suspended_package_allocations set ended_at=now(),outcome='no_show' where id=$1",[allocation])
  await db.query("update crm.suspended_package_units set state='withdrawn' where id=$1",[unit])
  await as(ids.admin,async()=>{await publish('21')})
  assert.equal(await scalar("select count(*)::int from crm.suspended_package_events where unit_id=$1 and event_kind='republished'",[unit]),1)
  console.log('PASS · İç PostgreSQL tahsisi, sıfır fiyat, tekrar isteği, ikinci tahsisin reddi')
  console.log('PASS · SQL rol, üç rol Genel Bakış, sekiz modül okuma sözleşmeleri, kampanya sahipliği ve idempotent taslak, audit ve destek kapsamı')

  await db.exec(`create table public.business_profiles(id uuid primary key);
    create table public.categories(id uuid primary key);
    create table public.products(id uuid primary key,business_id uuid,category_id uuid);
    insert into public.business_profiles values(gen_random_uuid());
    insert into public.categories values(gen_random_uuid());
    insert into public.products select gen_random_uuid(),b.id,c.id from public.business_profiles b cross join public.categories c;`)
  const pair=(await db.query(`select crm_p.id package_id,crm_p.business_id,crm_p.category,
    web.id web_product,web.business_id web_business,web.category_id web_category
    from crm.packages crm_p cross join public.products web limit 1`)).rows[0]
  const product=()=>scalar(`insert into crm.website_identity_links(entity,website_id,package_id,evidence)
    values('product',$1,$2,'Isolated bridge fixture') returning website_id`,[pair.web_product,pair.package_id])
  await rejected(product,'23514')
  await db.query(`insert into crm.website_identity_links(entity,website_id,business_id,evidence)
    values('business',$1,$2,'Isolated bridge fixture')`,[pair.web_business,pair.business_id])
  await db.query(`insert into crm.website_identity_links(entity,website_id,category,evidence)
    values('category',$1,$2,'Isolated bridge fixture')`,[pair.web_category,pair.category])
  assert.equal(await product(),pair.web_product)
  await rejected(product,'23505')
  await as(ids.admin,async()=>rejected(()=>db.exec('select * from crm.website_identity_links')))
  console.log('PASS · Web kimlik eşlemesi, işletme ve kategori önkoşulu, mükerrer kayıt ve doğrudan erişim reddi')
}
