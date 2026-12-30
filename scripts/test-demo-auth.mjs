import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash, randomBytes, randomUUID, scryptSync } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { resolve, dirname, basename } from 'node:path'
import { demoAuth } from '../server/demoAuth.ts'
import { loadDemoData } from '../server/demoStaff.ts'
import { staffRoleLabels } from '../src/domain/staffRoles.ts'
import { withinAttribution } from '../server/marketing.ts'
import { createReservationChanges } from '../server/reservationChanges.ts'
import { classifySla } from '../server/support.ts'
import { badgeAt } from '../server/businesses.ts'
import { buckets,readOverviewRange } from '../server/overviewDates.ts'
import { createRfm,scoreRfm } from '../server/rfm.ts'
import { segments } from '../src/domain/analytics.ts'
import { becomesPassive,demandValue,errors,riskTier } from '../server/predictions.ts'

const root = mkdtempSync(join(tmpdir(), 'sonlokma-auth-'))
let handle
try {
  mkdirSync(join(root, 'data/generated'), { recursive: true })
  mkdirSync(join(root, '.demo-local'))
  const data = 'data/generated/sonlokma-crm-expanded.json'
  copyFileSync(data, join(root, data))
  mkdirSync(join(root,'sonlokma-web-main/data'),{recursive:true})
  const catalog='sonlokma-web-main/data/urunler.json'
  copyFileSync(catalog,join(root,catalog))
  const { staff, tables } = loadDemoData(root)
  const accounts = [...staff.values()].map((profile, index) => {
    const password = randomBytes(18).toString('base64url')
    const salt = randomBytes(16).toString('hex')
    const email = 'test-' + index + '@example.invalid'
    return { profile, email, password, salt, digest: scryptSync(password, salt, 32).toString('hex') }
  })
  const accountFile = join(root, '.demo-local/accounts.json')
  const config = Object.fromEntries(accounts.map(({ profile, email, salt, digest }) =>
    [profile.id, { email, salt, digest }]))
  writeFileSync(accountFile, JSON.stringify(config))

  let time = Date.now()
  const plugin = demoAuth({ lifetimeSeconds: 10, now: () => time })
  plugin.configureServer({ config: { root }, middlewares: { use(_path, middleware) { handle = middleware } } })
  const host = '127.0.0.1'
  const origin = 'http://' + host
  const request = async (url, { cookie, body, headers } = {}) => {
    const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), {
      url, method: body === undefined ? 'GET' : 'POST', socket: { remoteAddress: host },
      headers: { host, cookie, ...(body !== undefined && { origin }), ...headers },
    })
    let status
    let payload
    const responseHeaders = new Headers()
    await handle(req, {
      setHeader: (name, value) => responseHeaders.set(name, value),
      writeHead: (code, values = {}) => {
        status = code
        for (const [name, value] of Object.entries(values)) responseHeaders.set(name, value)
      },
      end: value => { payload = responseHeaders.get('Content-Type')?.startsWith('text/csv') ? value : JSON.parse(value) },
    })
    return { status, headers: responseHeaders, json: async () => payload }
  }
  const login = ({ email, password, profile }, overrides) => request('/login', {
    body: { email, password, role: profile.role, ...overrides },
  })
  const cookieOf = response => response.headers.get('set-cookie').split(';')[0]
  const sessions = new Map()
  for (const account of accounts) {
    const result = await login(account)
    assert.equal(result.status, 200)
    assert.match(result.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/)
    const session = await result.json()
    assert.equal(session.role, account.profile.role)
    assert.equal(session.name, staffRoleLabels[account.profile.role])
    sessions.set(account.profile.id, cookieOf(result))
  }
  const admin = accounts.find(account => account.profile.role === 'ADMIN')
  const marketing = accounts.find(account => account.profile.role === 'MARKETING')
  const support = accounts.find(account => account.profile.role === 'SUPPORT' &&
    tables.support_assignments.some(row => row.staff_id === account.profile.id && !row.ended_at))
  const get = (account, url, headers) => request(url, { cookie: sessions.get(account.profile.id), headers })
  assert.equal((await request('/session')).status, 401)
  assert.equal((await request('/overview')).status, 401)
  const adminOverview = await (await get(admin, '/overview')).json()
  assert.equal(adminOverview.metrics[0].value, 19574300)
  const marketingOverview = await (await get(marketing, '/overview?role=ADMIN')).json()
  assert.deepEqual(marketingOverview.metrics.map(metric => metric.id), ['K03', 'K04', 'K07'])
  const supportOverview = await (await get(support, '/overview?role=ADMIN')).json()
  assert.deepEqual(supportOverview.charts.map(chart => chart.id), ['G19', 'G20'])
  assert.equal((await get(support, '/overview?preset=unknown')).status, 400)
  assert.equal((await login(admin, { password: 'wrong' })).status, 401)
  assert.equal((await login(marketing, { role: 'ADMIN' })).status, 403)
  assert.equal((await get(marketing, '/access?path=/musteri-hizmetleri')).status, 403)
  assert.equal((await get(support, '/access?path=/pazarlama')).status, 403)
  assert.equal((await get(marketing, '/access?path=/pazarlama&action=create')).status, 200)
  assert.equal((await get(marketing, '/access?path=/pazarlama&action=approve')).status, 403)
  assert.equal((await get(support, '/access?path=/musteri-hizmetleri&action=export')).status, 403)
  const payment = tables.payment_records[0].id
  assert.equal((await get(admin, '/records/finance/' + payment)).status, 200)
  assert.equal((await get(marketing, '/records/finance/' + payment, { 'x-role': 'ADMIN' })).status, 404)
  assert.equal((await get(support, '/records/finance/' + payment)).status, 404)

  const assigned = tables.support_assignments.filter(row => row.staff_id === support.profile.id && !row.ended_at)
  const own = tables.support_tickets.find(row => assigned.some(item => item.ticket_id === row.id))
  const other = tables.support_tickets.find(row => !assigned.some(item => item.ticket_id === row.id))
  const outsideStudent = tables.students.find(student => !tables.support_tickets.some(row =>
    row.student_id === student.id && assigned.some(item => item.ticket_id === row.id)))
  assert.equal((await get(support, '/records/ticket/' + own.id)).status, 200)
  assert.equal((await get(support, '/records/ticket/' + other.id)).status, 404)
  assert.equal((await get(support, '/records/student/' + outsideStudent.id)).status, 404)
  assert.equal((await get(marketing, '/records/student/' + own.student_id)).status, 404)
  const student = await (await get(support, '/records/student/' + own.student_id)).json()
  assert.deepEqual(Object.keys(student.record).sort(), ['account_status', 'display_name', 'id'])
  for (const account of accounts) {
    assert.equal((await get(account, '/export/contacts')).status, 403)
    assert.equal((await request('/suspended/manual-assignment', {
      cookie: sessions.get(account.profile.id), body: {},
    })).status, 403)
  }

  assert.equal((await request('/students')).status, 401)
  assert.equal((await request('/students/' + own.student_id)).status, 401)
  assert.equal((await get(marketing, '/students/' + own.student_id)).status, 403)
  assert.equal((await get(marketing, '/students')).status, 403)
  assert.equal((await get(support, '/students/' + outsideStudent.id)).status, 404)
  assert.equal((await get(support, '/students/export')).status, 403)
  const studentProfile = await (await get(admin, '/students/' + own.student_id)).json()
  assert.equal(studentProfile.editVersion, 0)
  const update = (account, body) => request('/students/' + own.student_id + '/change', {
    cookie: sessions.get(account.profile.id), body,
  })
  assert.equal((await update(support, { action: 'archive', version: 0 })).status, 403)
  assert.equal((await update(admin, { action: 'rename', name: '123', version: 0 })).status, 400)
  assert.equal((await update(admin, { action: 'rename', name: 'Demo Profil Düzeltmesi', version: 0 })).status, 200)
  assert.equal((await update(admin, { action: 'archive', version: 0 })).status, 409)
  assert.equal((await update(admin, { action: 'archive', version: 1 })).status, 200)
  const archived = await (await get(admin, '/students/' + own.student_id)).json()
  assert.equal(archived.account, 'archived')
  assert.deepEqual(archived.reservations, studentProfile.reservations)
  assert.equal((await update(admin, { action: 'restore', version: 2 })).status, 200)
  const restored = await (await get(admin, '/students/' + own.student_id)).json()
  assert.equal(restored.account, 'active')
  assert.equal(restored.name, 'Demo Profil Düzeltmesi')
  const exportResult = await get(marketing, '/students/export?badge=sonlokma-elcisi')
  assert.match(exportResult.headers.get('Content-Type'), /text\/csv/)
  assert.doesNotMatch(await exportResult.json(), /[a-f0-9]{8}-|@|Demo Profil Düzeltmesi/)
  const changes = JSON.parse(readFileSync(join(root, '.demo-local/student-changes.json'), 'utf8'))
  assert.deepEqual(changes.map(row => row.action), ['rename','archive','restore'])
  assert.ok(changes.every(row => row.staffId === admin.profile.id && row.studentId === own.student_id))
  assert.deepEqual(readFileSync(join(root, data)), readFileSync(data))

  const businessId = tables.businesses[0].id
  assert.equal((await request('/businesses')).status,401)
  assert.equal((await get(support,'/businesses/'+businessId+'?preset=custom&from=2026-01-01&to=2026-01-01')).status,404)
  const beforeBusiness = await (await get(admin,'/businesses/'+businessId)).json()
  const marketBusiness = await (await get(marketing,'/businesses/'+businessId+'?role=ADMIN')).json()
  assert.equal(marketBusiness.finance,undefined)
  assert.equal(marketBusiness.trust,undefined)
  const writeBusiness = (actor,body) => request('/businesses/'+businessId+'/change',{
    cookie:sessions.get(actor.profile.id),body,
  })
  assert.equal((await writeBusiness(marketing,{action:'archive',version:0})).status,403)
  assert.equal((await writeBusiness(support,{action:'rename',name:'Yetkisiz',version:0})).status,403)
  assert.equal((await writeBusiness(admin,{action:'rename',name:'123 Test İşletmesi',version:0})).status,200)
  assert.equal((await writeBusiness(admin,{action:'archive',version:0})).status,409)
  assert.equal((await writeBusiness(admin,{action:'archive',version:1})).status,200)
  const archivedBusiness = await (await get(admin,'/businesses/'+businessId)).json()
  assert.equal(archivedBusiness.partnership,'archived')
  assert.deepEqual(archivedBusiness.reservations,beforeBusiness.reservations)
  assert.equal((await writeBusiness(admin,{action:'restore',version:2})).status,200)
  assert.equal((await (await get(admin,'/businesses/'+businessId)).json()).partnership,beforeBusiness.partnership)
  const businessLog = JSON.parse(readFileSync(join(root,'.demo-local/business-changes.json'),'utf8'))
  assert.deepEqual(businessLog.map(row=>row.action),['rename','archive','restore'])
  assert.ok(businessLog.every(row=>row.businessId===businessId && row.staffId===admin.profile.id))
  assert.deepEqual(readFileSync(join(root,data)),readFileSync(data))

  assert.equal((await request('/reservations')).status,401)
  const anyReservation = tables.reservations[0]
  assert.equal((await get(marketing,'/reservations/'+anyReservation.id)).status,403)
  assert.equal((await get(support,'/reservations/'+tables.reservations.find(row=>!tables.support_tickets.some(ticket=>
    ticket.reservation_id===row.id&&assigned.some(item=>item.ticket_id===ticket.id))).id)).status,404)
  const editable = tables.reservations.find(row=>row.kind==='standard'&&row.current_status==='reserved')
  const wrong = tables.reservations.find(row=>row.kind==='suspended')
  const changeReservation=(actor,id,body)=>request('/reservations/'+id+'/change',{cookie:sessions.get(actor.profile.id),body})
  const draft={status:'delivered',version:0,reason:'Demo teslim teyidi'}
  const futureBooking={...editable,id:randomUUID(),booked_at:'2026-12-24T13:00:00+03:00'}
  const futureScheduled={...editable,id:randomUUID(),pickup_window_id:null,scheduled_at_source:'2026-12-24T13:00:00+03:00'}
  const futureWindow={...editable,id:randomUUID(),pickup_window_id:randomUUID()}
  const temporaryOperations=createReservationChanges(root,{...tables,reservations:[futureBooking,futureScheduled,futureWindow],
    pickup_windows:[{id:futureWindow.pickup_window_id,business_id:futureWindow.business_id,starts_at:'2026-12-24T13:00:00+03:00'}]},()=>Date.parse('2026-12-25T14:00:00+03:00'))
  for(const row of [futureBooking,futureScheduled,futureWindow]){
    assert.equal(temporaryOperations.apply(admin.profile,row.id,draft).status,409)
    assert.equal(temporaryOperations.get(row.id),undefined)
  }
  assert.equal((await changeReservation(support,editable.id,draft)).status,403)
  assert.equal((await changeReservation(admin,wrong.id,draft)).status,409)
  assert.equal((await changeReservation(admin,editable.id,{...draft,reason:'xx'})).status,400)
  assert.equal((await changeReservation(admin,editable.id,draft)).status,200)
  assert.equal((await changeReservation(admin,editable.id,draft)).status,200)
  assert.equal((await changeReservation(admin,editable.id,{...draft,status:'canceled'})).status,409)
  const edited = await (await get(admin,'/reservations/'+editable.id)).json()
  assert.equal(edited.status,'delivered')
  assert.ok(edited.lines.every(line=>line.ordered===line.delivered))
  const operationLog=JSON.parse(readFileSync(join(root,'.demo-local/reservation-changes.json'),'utf8'))
  assert.equal(operationLog.length,1)
  assert.deepEqual([operationLog[0].actor,operationLog[0].previous,operationLog[0].reason],[admin.profile.id,'reserved',draft.reason])
  assert.deepEqual(readFileSync(join(root,data)),readFileSync(data))

  const marketPath = '/marketing'
  const analytics = await (await get(admin, marketPath+'/overview')).json()
  assert.equal(analytics.rows.length,8)
  assert.equal(tables.campaign_audiences.length,423)
  assert.equal(analytics.rows.reduce((sum,row)=>sum+row.raw,0),69)
  assert.equal(analytics.summary.deliveries,111)
  assert.deepEqual([analytics.summary.converted,analytics.summary.reached],[73,250])
  assert.deepEqual(analytics.metrics.map(row=>row.value),[8,264,250,111,24,.292])
  assert.deepEqual(analytics.channelPerformance.map(row=>[row.exposures,row.clicks,row.reached,row.converted]),
    [[326,270,172,47],[246,206,144,47]])
  assert.ok(analytics.rows.filter(row=>row.stages.length).every(row=>
    row.stages.every((stage,index)=>index===0||stage.count<=row.stages[index-1].count)))
  assert.ok(analytics.rows.some(row=>row.stages.length===4&&row.engagement!==null))
  const eventKeys=new Set()
  const channelCounts=new Map()
  const eventGroups=new Map()
  for(const event of tables.campaign_events){
    assert.ok(!eventKeys.has(event.id))
    eventKeys.add(event.id)
    const key=[event.campaign_id,event.student_id,event.kind,event.occurred_at].join('|')
    eventGroups.set(key,(eventGroups.get(key)??0)+1)
    const campaign=tables.campaigns.find(row=>row.id===event.campaign_id)
    if(!campaign||event.occurred_at<campaign.starts_at||event.occurred_at>campaign.ends_at||
      !['clicked',campaign.channel==='e-posta'?'sent':'impression'].includes(event.kind))continue
    const consentIds=new Set(tables.communication_consents.filter(row=>
      row.student_id===event.student_id&&row.channel===campaign.channel).map(row=>row.id))
    const stateAt=date=>tables.consent_events.filter(row=>consentIds.has(row.consent_id)&&row.occurred_at<=date)
      .sort((a,b)=>b.occurred_at.localeCompare(a.occurred_at)||b.id.localeCompare(a.id))[0]
    if(stateAt(event.occurred_at)?.status!=='granted')continue
    const valid= tables.campaign_audiences.some(row=>{
      if(row.campaign_id!==campaign.id||row.student_id!==event.student_id||row.selected_at>event.occurred_at)return false
      const state=stateAt(row.selected_at)
      return state?.status==='granted'&&state.id===row.consent_event_id
    })
    if(!valid)continue
    const counts=channelCounts.get(campaign.channel)??{clicks:0,total:0,students:new Set()}
    counts[event.kind==='clicked'?'clicks':'total']+=event.count||1
    counts.students.add(event.student_id)
    channelCounts.set(campaign.channel,counts)
  }
  assert.equal([...eventGroups.values()].filter(count=>count>1).reduce((sum,count)=>sum+count,0),466)
  for(const [channel,expected] of [['uygulama',[270,326]],['e-posta',[206,246]]]){
    const raw=channelCounts.get(channel)
    assert.deepEqual([raw.clicks,raw.total],expected)
    assert.ok(raw.students.size<raw.clicks+raw.total)
    const api=analytics.rows.filter(row=>row.channel===channel)
    assert.deepEqual(['clicks','exposures'].map(key=>api.reduce((sum,row)=>sum+(row[key]??0),0)),expected)
  }
  assert.ok(analytics.rows.some(row=>row.finance.roas!==null&&row.finance.cpa!==null))
  assert.ok(analytics.rows.some(row=>row.finance.roas===null))
  assert.ok(analytics.rows.every(row=>row.exposures ? row.ctr===row.clicks/row.exposures : row.ctr===null))
  const window = 7*86400000
  assert.equal(withinAttribution(0,1,window),true)
  assert.equal(withinAttribution(0,1,window+1),false)
  assert.equal(withinAttribution(2,1,window),false)
  const market = await (await get(marketing, marketPath+'/overview?role=ADMIN')).json()
  assert.ok(market.rows.every(row=>!Object.hasOwn(row,'finance')))
  const campaign = (actor, path, body) => request(marketPath+path,{cookie:sessions.get(actor.profile.id),body})
  assert.equal((await get(support,marketPath+'/overview')).status,403)
  assert.equal((await get(support,marketPath+'/campaigns/'+analytics.rows[0].id)).status,403)
  assert.equal((await campaign(support,'/audience-preview',{channel:'uygulama',rules:{}})).status,403)
  const audience = await (await campaign(marketing,'/audience-preview',{channel:'uygulama',rules:{}})).json()
  const passive = await (await campaign(marketing,'/audience-preview',{channel:'uygulama',rules:{life:'passive'}})).json()
  assert.ok(audience.eligible>passive.eligible&&audience.eligible<=audience.matched)
  assert.doesNotMatch(JSON.stringify(audience),/@|student_id|consent_id/)
  const id=randomUUID()
  const plan={name:'Kampanya denetimi',goal:'Sadakat',type:'Bağlılık',channel:'uygulama',from:'2026-12-25',to:'2026-12-29',
    budget:'100',message:'Sentetik onay testi.',promotion:'',rules:{}}
  const path='/campaigns/'+id
  assert.equal((await campaign(support,'/campaigns',{id,plan})).status,403)
  assert.equal((await campaign(marketing,'/campaigns',{id,plan})).status,201)
  const otherMarketer = accounts.find(row=>row.profile.role==='MARKETING'&&row!==marketing)
  assert.equal((await get(otherMarketer,marketPath+path)).status,404)
  assert.equal((await campaign(otherMarketer,path+'/edit',{version:1,plan})).status,404)
  assert.equal((await campaign(marketing,path+'/edit',{version:1,plan:{...plan,name:'Kampanya revizyonu'}})).status,200)
  assert.equal((await campaign(marketing,path+'/submit',{version:2})).status,200)
  const reason='Demo denetim gerekçesi.'
  assert.equal((await campaign(marketing,path+'/approve',{version:3,reason})).status,403)
  assert.equal((await campaign(admin,path+'/approve',{version:2,reason})).status,409)
  assert.equal((await campaign(admin,path+'/request-changes',{version:3,reason})).status,200)
  assert.equal((await campaign(marketing,path+'/submit',{version:4})).status,200)
  assert.equal((await campaign(admin,path+'/approve',{version:5,reason})).status,200)
  assert.equal((await campaign(admin,path+'/schedule',{version:6,reason})).status,200)
  const finalCampaign=await (await get(admin,marketPath+path)).json()
  assert.equal(finalCampaign.status,'scheduled')
  assert.deepEqual(finalCampaign.history.map(row=>row.state),['draft','draft','pending','changes','pending','approved','scheduled'])
  assert.ok(finalCampaign.history.every(row=>row.actor===admin.profile.name||row.actor===marketing.profile.name))
  assert.equal(finalCampaign.owner,marketing.profile.name)
  assert.equal(createHash('sha256').update(readFileSync(join(root,data))).digest('hex'),
    'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
  console.log('PASS · Pazarlama, 111 atıf, izin ve finans sınırları, hedef kitle, sürümlü onay akışı ve kaynak SHA-256.')

  const supportPath='/support'
  const baselineSupport=await (await get(admin,supportPath+'/overview')).json()
  assert.deepEqual(baselineSupport.metrics.slice(0,2).map(row=>row.value),[200,43])
  for(const [status,count] of [['open',29],['in_progress',14],['resolved',157]]){
    const page=await (await get(admin,supportPath+'/tickets?status='+status)).json()
    assert.equal(page.total,count)
    assert.ok(page.rows.every(row=>row.status===status))
  }
  assert.deepEqual([baselineSupport.met,baselineSupport.measured,baselineSupport.overdue],[84,140,14])
  assert.deepEqual(baselineSupport.metrics.slice(4).map(row=>row.value),[7,40])
  assert.deepEqual(baselineSupport.satisfaction.counts,[0,13,15,17,11])
  assert.equal(baselineSupport.satisfaction.eligible,157)
  for(const [parameters,total] of [['scope=active',43],['scope=unanswered',29],['scope=measured',140],['rating=5',11]]){
    const page=await (await get(admin,supportPath+'/tickets?'+parameters)).json()
    assert.equal(page.total,total)
    assert.equal(Object.values(page.counts).reduce((sum,count)=>sum+count,0),total)
    if(parameters==='scope=unanswered')assert.ok(page.rows.every(row=>row.first===null&&row.status!=='resolved'))
    if(parameters==='rating=5')assert.ok(page.rows.every(row=>row.rating?.score===5))
  }
  assert.equal((await get(admin,supportPath+'/tickets?rating=6')).status,400)
  assert.equal((await get(admin,supportPath+'/tickets?scope=all-data')).status,400)
  const extended=readOverviewRange(new URLSearchParams({preset:'custom',from:'2028-02-01',to:'2028-03-01'}),'2028-03-02T00:00:00+03:00')
  assert.deepEqual(buckets(extended.range,'month').map(row=>row.to),['2028-02-29','2028-03-01'])
  const early=await (await get(admin,supportPath+'/overview?preset=custom&from=2026-01-01&to=2026-11-30')).json()
  assert.ok(early.measured<baselineSupport.measured)
  assert.ok(early.satisfaction.count<baselineSupport.satisfaction.count)
  const laterReply=tables.support_messages.find(message=>{
    const ticket=tables.support_tickets.find(row=>row.id===message.ticket_id)
    return ticket&&Date.parse(message.occurred_at)-Date.parse(ticket.opened_at)>86400000
  })
  const opened=tables.support_tickets.find(row=>row.id===laterReply.ticket_id).opened_at
  const openedDay=new Date(Date.parse(opened)+3*3600000).toISOString().slice(0,10)
  const pastTicket=await (await get(admin,supportPath+'/tickets/'+laterReply.ticket_id+'?preset=custom&from=2026-01-01&to='+openedDay)).json()
  assert.equal(pastTicket.first,null)
  for(const limit of [2,24].map(hours=>hours*3600000)){
    assert.equal(classifySla(limit,limit,limit+1),'on_time')
    assert.equal(classifySla(limit,limit+1,limit+2),'late')
    assert.equal(classifySla(limit,Infinity,limit-1),'waiting')
    assert.equal(classifySla(limit,Infinity,limit+1),'overdue')
    assert.equal(classifySla(NaN,limit,limit+1),'unknown')
  }
  const supportTicket=(actor,id)=>get(actor,supportPath+'/tickets/'+id)
  const supportWrite=(actor,id,action,body)=>request(supportPath+'/tickets/'+id+'/'+action,{cookie:sessions.get(actor.profile.id),body})
  for(const endpoint of ['/overview','/tickets','/tickets/'+own.id,'/tickets/'+own.id+'/timeline']){
    assert.equal((await request(supportPath+endpoint)).status,401)
    assert.equal((await get(marketing,supportPath+endpoint)).status,403)
  }
  assert.equal((await supportWrite(marketing,own.id,'respond',{version:0,message:'Demo testi'})).status,403)
  assert.equal((await supportTicket(support,other.id)).status,404)
  const scopedRatings=await (await get(support,supportPath+'/tickets?rating=5&role=ADMIN')).json()
  assert.ok(scopedRatings.rows.every(row=>assigned.some(entry=>entry.ticket_id===row.id)))
  assert.equal((await supportWrite(support,other.id,'respond',{version:0,message:'Demo testi'})).status,404)
  assert.equal((await supportTicket(support,own.id)).status,200)
  const scopedSupport=await (await get(support,supportPath+'/overview')).json()
  assert.equal(scopedSupport.workload,undefined)
  assert.ok(scopedSupport.metrics[0].value<200)
  const candidate=tables.support_tickets.find(row=>row.category==='missing_item'&&!tables.complaint_reviews.some(review=>review.ticket_id===row.id))
  const originalOwner=tables.support_assignments.find(row=>row.ticket_id===candidate.id)
  const responder=accounts.find(row=>row.profile.id===originalOwner.staff_id)
  const successor=accounts.find(row=>row.profile.role==='SUPPORT'&&row!==responder)
  const businessBefore=await (await get(admin,'/businesses/'+candidate.business_id)).json()
  const candidateProfile=await (await supportTicket(responder,candidate.id)).json()
  assert.equal(candidateProfile.complaint.status,'pending')
  assert.equal((await get(responder,'/students/'+candidate.student_id)).status,200)
  assert.equal((await get(responder,'/reservations/'+candidate.reservation_id)).status,200)
  const reasonText='Sentetik kanıt ve karar testi.'
  const run=(actor,action,version,extra={})=>supportWrite(actor,candidate.id,action,{version,reason:reasonText,...extra})
  assert.equal((await run(responder,'review-complaint',0,{decision:'verified'})).status,403)
  assert.equal((await run(admin,'review-complaint',0,{decision:'verified'})).status,200)
  assert.equal((await run(admin,'review-complaint',0,{decision:'verified'})).status,409)
  const afterTrust=await (await get(admin,'/businesses/'+candidate.business_id)).json()
  assert.equal(afterTrust.trust.current,Math.max(0,businessBefore.trust.current-3))
  assert.equal(afterTrust.trust.moves.length,businessBefore.trust.moves.length+1)
  assert.equal(afterTrust.trust.badge,badgeAt(afterTrust.trust.current,tables.businesses.find(row=>row.id===candidate.business_id).rating_catalog))
  const disputed=tables.support_tickets.find(row=>row.category==='package_canceled'&&!tables.complaint_reviews.some(review=>review.ticket_id===row.id)&&
    tables.reservation_status_events.some(event=>event.reservation_id===row.reservation_id&&event.status==='canceled'&&event.actor_kind==='student'))
  const disputedBefore=await (await get(admin,'/businesses/'+disputed.business_id)).json()
  assert.equal((await supportWrite(admin,disputed.id,'review-complaint',{version:0,decision:'verified',reason:reasonText})).status,409)
  assert.equal((await supportWrite(admin,disputed.id,'review-complaint',{version:0,decision:'unverified',reason:reasonText})).status,200)
  const disputedAfter=await (await get(admin,'/businesses/'+disputed.business_id)).json()
  assert.deepEqual(disputedAfter.trust,disputedBefore.trust)
  const couponInput={reservation:candidate.reservation_id}
  assert.equal((await run(responder,'propose-compensation',1,couponInput)).status,200)
  assert.equal((await run(responder,'propose-compensation',2,couponInput)).status,403)
  assert.equal((await run(responder,'decide-compensation',2,{decision:'approved'})).status,403)
  assert.equal((await run(admin,'decide-compensation',2,{decision:'changes'})).status,200)
  assert.equal((await run(responder,'propose-compensation',3,couponInput)).status,200)
  assert.equal((await run(admin,'decide-compensation',4,{decision:'approved'})).status,200)
  const approved=await (await supportTicket(responder,candidate.id)).json()
  assert.equal(approved.compensation.status,'approved')
  assert.equal(approved.compensation.percent,30)
  assert.ok(approved.compensation.amount>0)
  assert.equal((await run(admin,'assign',5,{decision:marketing.profile.id})).status,409)
  assert.equal((await run(admin,'assign',5,{decision:successor.profile.id})).status,200)
  assert.equal((await supportTicket(responder,candidate.id)).status,404)
  assert.equal((await supportTicket(successor,candidate.id)).status,200)
  assert.equal((await get(successor,'/reservations/'+candidate.reservation_id)).status,200)
  const moved=await (await supportTicket(successor,candidate.id)).json()
  assert.equal((await run(successor,'transition',6,{decision:moved.status})).status,409)
  const next=moved.transitions[0]
  assert.equal((await run(successor,'transition',6,{decision:next})).status,200)
  const changed=await (await supportTicket(successor,candidate.id)).json()
  assert.equal(changed.status,next)
  if(next==='resolved')assert.equal((await run(successor,'transition',7,{decision:'in_progress'})).status,200)
  const replied=await (await supportTicket(successor,candidate.id)).json()
  assert.equal((await run(successor,'respond',replied.version,{message:'Yerel demo desteği kaydedildi.'})).status,200)
  const timeline=await (await get(successor,supportPath+'/tickets/'+candidate.id+'/timeline')).json()
  assert.ok(timeline.some(row=>row.label==='Demo yanıtı'))
  assert.deepEqual(readFileSync(join(root,data)),readFileSync(data))
  const extendedSource=JSON.parse(readFileSync(join(root,data),'utf8'))
  extendedSource.tables.reservations.push({...extendedSource.tables.reservations[0],id:randomUUID(),booked_at:'2027-01-05T19:00:00.000Z'})
  writeFileSync(join(root,data),JSON.stringify(extendedSource))
  assert.equal(loadDemoData(root).asOf,'2027-01-05T19:00:00.001Z')
  copyFileSync(data,join(root,data))
  console.log('PASS · Destek KPI, SLA, tarih kesimi, memnuniyet, rol ve satır kapsamı, doğrulama, tek güven hareketi, telafi, atama, bağlı kayıtlar ve zaman çizelgesi.')

  const revoked = sessions.get(support.profile.id)
  const suspendedPath='/suspended'
  const suspended=await (await get(admin,suspendedPath+'/overview')).json()
  assert.deepEqual(suspended.metrics.map(row=>row.value),[100,87,306,10,244,2673000])
  assert.deepEqual([suspended.impact.students,suspended.impact.delivered,suspended.impact.unknownBadges],[110,244,24])
  assert.equal(suspended.states.reduce((sum,row)=>sum+row.count,0),306)
  const donors=await (await get(admin,suspendedPath+'/volunteers')).json()
  assert.equal(donors.total,100)
  const donor=await (await get(admin,suspendedPath+'/volunteers/'+donors.rows[0].id)).json()
  assert.ok(donor.email&&Array.isArray(donor.history))
  for(const account of [marketing,support]){
    assert.equal((await get(account,suspendedPath+'/volunteers')).status,403)
    assert.equal((await get(account,suspendedPath+'/volunteers/'+donor.id+'?role=ADMIN')).status,403)
  }
  const supportSuspended=await (await get(support,suspendedPath+'/overview')).json()
  assert.equal(supportSuspended.limited,true)
  assert.equal(supportSuspended.metrics[5].value,null)
  assert.equal((await get(marketing,suspendedPath+'/packages')).status,403)
  assert.equal((await request(suspendedPath+'/overview')).status,401)
  assert.equal((await request(suspendedPath+'/allocate',{cookie:sessions.get(admin.profile.id),body:{}})).status,403)
  console.log('PASS · Askıda paket toplamları, katkı ayrımı, gönüllü kayıt kapsamı ve personel tahsis yasağı.')
  const an='/analytics/overview'
  const analysis=await (await get(admin,an)).json()
  assert.deepEqual([analysis.scope,analysis.metrics[4].value,analysis.metrics[5].value],[511,289,284])
  assert.equal(analysis.cells.reduce((sum,row)=>sum+row.count,0),511)
  assert.equal(analysis.cube.reduce((sum,row)=>sum+row.count,0),511)
  assert.equal(analysis.cohorts.reduce((sum,row)=>sum+row.size,0),511)
  assert.equal(analysis.cohorts[0].cells[1].count,70)
  assert.equal(analysis.cohorts.at(-1).cells[0].partial,true)
  assert.equal(analysis.cohorts.at(-1).cells[1].count,null)
  assert.equal(analysis.flows.reduce((sum,row)=>sum+row.count,0),446)
  assert.ok(analysis.diagnostic.every(row=>row.repeat<=row.sample&&row.passive<=row.sample))
  const sampleCode=scoreRfm(14,5,45000,Date.parse('2026-12-24T09:00:00Z'))
  assert.deepEqual([sampleCode.code,sampleCode.score],['544',13])
  const codes=new Set()
  for(const days of [0,15,31,61,121])for(const count of [1,2,3,5,8])for(const money of [1,10000,25000,45000,70000]){
    const value=scoreRfm(days,count,money,Date.parse('2026-12-24T09:00:00Z'))
    assert.ok(Object.hasOwn(segments,value.segment))
    codes.add(value.code)
  }
  assert.equal(codes.size,125)
  const fixtureStart=Date.parse('2026-12-01T00:00:00+03:00')
  const fixtureEnd=Date.parse('2026-12-24T12:00:00+03:00')
  const fixtureRfm=createRfm({
    students:[{id:'one'}],packages:[{id:'box',category:'Fırın'}],
    reservations:[{id:'paid',student_id:'one',kind:'standard'},{id:'suspended',student_id:'one',kind:'suspended'},
      {id:'canceled',student_id:'one',kind:'standard'},{id:'no-show',student_id:'one',kind:'standard'},
      {id:'future',student_id:'one',kind:'standard'}],
    reservation_items:['paid','suspended','canceled','no-show','future'].map(reservation_id=>
      ({reservation_id,kind:reservation_id==='suspended'?'suspended':'standard',package_id:'box',unit_price_kurus:5000,delivered_quantity:3})),
    reservation_status_events:[{reservation_id:'paid',status:'delivered',occurred_at:'2026-12-10T10:00:00+03:00'},
      {reservation_id:'suspended',status:'delivered',occurred_at:'2026-12-15T10:00:00+03:00'},
      {reservation_id:'canceled',status:'canceled',occurred_at:'2026-12-15T10:00:00+03:00'},
      {reservation_id:'no-show',status:'no_show',occurred_at:'2026-12-16T10:00:00+03:00'},
      {reservation_id:'future',status:'delivered',occurred_at:'2026-12-28T10:00:00+03:00'}],
    promotion_redemptions:[{reservation_id:'paid',discount_kurus:2000,used_at:'2026-12-10T09:00:00+03:00'}],
    payment_records:[{reservation_id:'paid',amount_kurus:13000,status:'simulated_paid',occurred_at:'2026-12-10T09:00:00+03:00'}]
  }).score('one',fixtureStart,fixtureEnd)
  assert.deepEqual([fixtureRfm.days,fixtureRfm.frequency,fixtureRfm.money],[14,1,13000])
  const marketAnalysis=await (await get(marketing,an+'?role=ADMIN')).json()
  assert.equal(marketAnalysis.cube.length,0)
  assert.ok(marketAnalysis.segments.every(row=>!Object.hasOwn(row,'money')))
  assert.equal((await get(marketing,an+'?m=3')).status,400)
  assert.equal((await get(support,an)).status,403)
  assert.equal((await request(an)).status,401)
  const cell=analysis.cells.find(row=>row.count>0)
  const cellPath='/analytics/rfm/members?r='+cell.r+'&f='+cell.f
  assert.equal((await get(marketing,cellPath)).status,403)
  const members=await (await get(admin,cellPath)).json()
  assert.equal(members.total,cell.count)
  const member=await (await get(admin,'/students/'+members.rows[0].id)).json()
  assert.equal(member.privateAnalytics.rfm.code,members.rows[0].code)
  const target=await (await campaign(marketing,'/audience-preview',{channel:'uygulama',rules:{rfm:'risk'}})).json()
  assert.equal(target.matched,156)
  assert.ok(target.eligible>0&&target.eligible<target.matched)
  const past=await (await get(admin,an+'?cut=2026-04-30')).json()
  assert.ok(past.scope<511&&past.cohorts.every(row=>row.month<='2026-04'))
  console.log('PASS · RFM 125 kod, matris, küp, kohort, geçiş, geçmiş kesim, hedef kitle ve 360° kapsamı.')
  const forecastPath='/analytics/predictions/demand'
  const forecast=await (await get(admin,forecastPath)).json()
  assert.deepEqual([forecast.days,forecast.observations,forecast.forecast.length,forecast.forecast[0].date],[357,2188,14,'2026-12-25'])
  assert.equal(forecast.history.at(-1).date,'2026-12-23')
  assert.ok(forecast.history.every(row=>row.date<'2026-12-24'))
  assert.equal(forecast.method,forecast.methods.reduce((a,b)=>a.validation.mae<=b.validation.mae?a:b).name)
  assert.ok(forecast.forecast.every(row=>row.low<=row.value&&row.value<=row.high))
  assert.equal((await (await get(admin,forecastPath+'?horizon=30')).json()).forecast.length,30)
  const suspendedForecast=await (await get(admin,forecastPath+'?kind=suspended&horizon=7')).json()
  assert.deepEqual([suspendedForecast.days,suspendedForecast.observations,suspendedForecast.forecast.length],[53,262,7])
  assert.ok(suspendedForecast.forecast.every(row=>row.low===null))
  assert.equal(demandValue([9,0,2,3,4,5,6],1,0),9)
  assert.equal(errors([{actual:0,predicted:2}]).wape,null)
  assert.equal(errors([{actual:10,predicted:8},{actual:6,predicted:8}]).rmse,2)
  assert.deepEqual([riskTier(29),riskTier(30),riskTier(45),riskTier(60)],['low','medium','high','passive'])
  const first=Date.parse('2026-01-01T12:00:00+03:00')
  assert.equal(becomesPassive(first,Date.parse('2026-03-03T12:00:00+03:00'),[]),true)
  assert.equal(becomesPassive(first,Date.parse('2026-03-03T12:00:00+03:00'),[Date.parse('2026-03-01T12:00:00+03:00')]),false)
  assert.equal((await request(forecastPath)).status,401)
  assert.equal((await get(support,forecastPath)).status,403)
  assert.equal((await get(marketing,'/analytics/models/performance')).status,403)
  assert.equal((await get(marketing,'/analytics/predictions/service')).status,403)
  const churn=await (await get(admin,'/analytics/predictions/churn')).json()
  assert.deepEqual([churn.eligible,churn.passive,churn.never],[155,356,289])
  assert.equal(churn.test.tp+churn.test.fp+churn.test.fn+churn.test.tn,127)
  assert.equal((await (await get(marketing,'/analytics/predictions/churn')).json()).business,undefined)
  const service=await (await get(support,'/analytics/predictions/service')).json()
  assert.ok(service.queue.every(row=>assigned.some(entry=>entry.ticket_id===row.id)))
  const decisions=await (await get(marketing,'/analytics/recommendations')).json()
  assert.ok(decisions.some(row=>row.href.includes('life=risk')))
  assert.ok(decisions.every(row=>row.group!=='Destek'&&row.group!=='Operasyon'))
  assert.equal(analysis.cube.filter(row=>row.count>0).length,49)
  console.log('PASS · Talep ufku, yürüyen kesit, sıfır payda, pasifleşme etiketi, SLA ve karar rol kapsamı.')
  const lab=(actor,path,body)=>request('/analytics/'+path,{cookie:sessions.get(actor.profile.id),body})
  const pivot=(actor,query)=>lab(actor,'olap/query',query)
  const basePivot={fact:'reservation',rows:'month',columns:'category',depth:'',measures:['reservations','students','cancelRate'],filters:{}}
  const pivotData=await (await pivot(admin,basePivot)).json()
  assert.equal(pivotData.total.reservations,2500)
  assert.ok(pivotData.cells.reduce((sum,row)=>sum+row.values.students,0)>pivotData.total.students)
  assert.equal(pivotData.cells.reduce((sum,row)=>sum+row.values.reservations,0),2500)
  const swapped=await (await pivot(admin,{...basePivot,rows:'category',columns:'month'})).json()
  assert.deepEqual(swapped.total,pivotData.total)
  const slice=await (await pivot(admin,{...basePivot,filters:{month:'2026-01',kind:'Standart'}})).json()
  assert.equal(slice.total.reservations,81)
  const daily=await (await lab(admin,'olap/drilldown',{...basePivot,rows:'day',columns:'',filters:{month:'2026-01',kind:'Standart'}})).json()
  assert.equal(daily.total.reservations,slice.total.reservations)
  assert.equal((await pivot(admin,{...basePivot,rows:'day',columns:'business',depth:'status'})).status,422)
  assert.equal((await pivot(marketing,{...basePivot,fact:'finance',measures:['fee']})).status,403)
  assert.equal((await pivot(support,basePivot)).status,403)
  assert.equal((await request('/analytics/olap/metadata')).status,401)
  const suppressed=await (await pivot(marketing,{...basePivot,rows:'day',columns:'',filters:{month:'2026-01'}})).json()
  assert.ok(suppressed.cells.some(row=>row.count===null))
  assert.equal(suppressed.total.reservations,null)
  const forecastDecision=await (await lab(admin,'scenarios/calculate',{scenario:'commission',values:{rate:20}})).json()
  const sameCommission=await (await lab(admin,'scenarios/calculate',{scenario:'commission',values:{rate:15}})).json()
  assert.equal(sameCommission.metrics[1].value,sameCommission.metrics[1].base)
  assert.ok(forecastDecision.metrics[1].value>forecastDecision.metrics[1].base)
  assert.equal((await lab(marketing,'scenarios/calculate',{scenario:'commission',values:{rate:20}})).status,403)
  assert.equal((await lab(marketing,'scenarios/calculate',{scenario:'discount',values:{aov:100}})).status,400)
  const discount=(funding)=>lab(admin,'scenarios/calculate',{scenario:'discount',funding,values:{discount:20,completion:80}})
  const [seller,platform]=await Promise.all(['business','platform'].map(async funding=>(await discount(funding)).json()))
  assert.equal(seller.metrics[0].value,platform.metrics[0].value)
  assert.ok(seller.metrics[2].value<platform.metrics[2].value)
  assert.equal(seller.heat.length,25)
  const supportSla=await (await lab(support,'scenarios/calculate',{scenario:'sla',values:{improvement:25}})).json()
  assert.ok(supportSla.metrics[1].value>=supportSla.metrics[1].base)
  assert.equal((await lab(marketing,'scenarios/calculate',{scenario:'sla',values:{}})).status,403)
  const solidarity=await (await lab(admin,'scenarios/calculate',{scenario:'solidarity',values:{gifts:3,gift:50,package:75}})).json()
  assert.equal(solidarity.metrics[1].value,2)
  const delivery=await (await lab(admin,'scenarios/calculate',{scenario:'delivery',values:{noShow:20,cancellation:20,completion:70}})).json()
  assert.ok(Math.abs(delivery.metrics.slice(1,5).reduce((sum,row)=>sum+row.value,0)-delivery.metrics[0].value)<.02)
  const one=await (await lab(marketing,'scenarios/calculate',{scenario:'winback',audience:['risk'],values:{}})).json()
  const duplicate=await (await lab(marketing,'scenarios/calculate',{scenario:'winback',audience:['risk','risk'],values:{}})).json()
  assert.deepEqual(duplicate.metrics,one.metrics)
  const compared=await (await lab(admin,'scenarios/compare',{scenario:'commission',values:{rate:20,lift:20}})).json()
  assert.equal(compared.runs.length,3)
  assert.deepEqual(readFileSync(join(root,data)),readFileSync(data))
  console.log('PASS · What-if formülleri, finansman ayrımı, tam paket, SLA, kitle tekilliği, rol sınırları ve OLAP pivot/hiyerarşi.')
  assert.equal((await request('/logout', { cookie: revoked, body: {} })).status, 200)
  assert.equal((await request('/session', { cookie: revoked })).status, 401)
  const audit = await (await get(admin, '/audit')).json()
  assert.equal(audit.events.filter(event => event.action === 'login').length, 6)
  assert.equal(audit.events.filter(event => event.action === 'logout').length, 1)
  assert.equal((await get(marketing, '/audit')).status, 403)
  for (const line of readFileSync(join(root, '.demo-local/audit.jsonl'), 'utf8').trim().split('\n')) {
    assert.deepEqual(Object.keys(JSON.parse(line)).sort(), ['action', 'occurred_at', 'staff_id'])
  }
  config[marketing.profile.id].active = false
  writeFileSync(accountFile, JSON.stringify(config))
  assert.equal((await login(marketing)).status, 403)
  assert.equal((await get(marketing, '/session')).status, 401)
  time += 10_001
  assert.equal((await get(admin, '/session')).status, 401)
  console.log('PASS · 6 hesap; etkinlik, oturum, izin matrisi, kayıt projeksiyonu, kuyruk, dışa aktarım, atama ve denetim.')
} finally {
  const target = resolve(root)
  if (dirname(target) === resolve(tmpdir()) && basename(target).startsWith('sonlokma-auth-')) {
    rmSync(target, { recursive: true, force: true })
  }
}
