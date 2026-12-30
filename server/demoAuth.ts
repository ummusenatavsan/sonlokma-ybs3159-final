import { createMarketing } from './marketing.ts'
import { createSupport } from './support.ts'
import { createSuspended } from './suspended.ts'
import { createAnalytics } from './analytics.ts'
import { createPredictions } from './predictions.ts'
import { createOlap } from './olap.ts'
import { createScenarios,scenarioAccess } from './scenarios.ts'
import { scenarioInputs,scenarioNames,type Scenario } from '../src/domain/decisionLab.ts'
import { createRfm } from './rfm.ts'
import { createCampaignChanges } from './campaignChanges.ts'
import { createReservations } from './reservations.ts'
import { createReservationChanges } from './reservationChanges.ts'
import { createBusinesses } from './businesses.ts'
import { createBusinessChanges } from './businessChanges.ts'
import { createStudentChanges } from './studentChanges.ts'
import { createStudents } from './students.ts'
import { createOverview } from './overview.ts'
import { randomBytes } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import type { StaffRole } from '../src/domain/staffRoles'

import { allowedPaths, permits, readRecord } from './demoPermissions.ts'
import { demoDirectory, demoIdentity, loadDemoData, type Staff } from './demoStaff.ts'
import { staffRoles } from '../src/domain/staffRoles.ts'
import { staffRoleLabels } from '../src/domain/staffRoles.ts'

function overview(role: StaffRole) {
  if (role === 'ADMIN') return { metrics: ['K01','K02','K03','K04','K05','K06','K07','K08'], charts: ['G01','G02','G03','G04','G05'] }
  if (role === 'MARKETING') return { metrics: ['K03','K04','K07'], charts: ['G02','G03'] }
  return { metrics: ['K08'], charts: ['G04'] }
}

function sessionView(staff: Staff) {
  return { name: staffRoleLabels[staff.role], role: staff.role, allowedPaths: allowedPaths(staff.role), overview: overview(staff.role) }
}

const cookieName = 'sonlokma_demo_session'
const lifetime = 30 * 60
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function reply(res: ServerResponse, status: number, payload: object) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(payload))
}

async function jsonBody(req: IncomingMessage, limit = 2048) {
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) return null
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}
async function credentials(req: IncomingMessage) {
  const data = await jsonBody(req)
  if (typeof data?.email !== 'string' || typeof data.password !== 'string' ||
      data.password.length > 128 || !staffRoles.includes(data.role)) return null
  return { email: data.email.trim().toLowerCase(), password: data.password, role: data.role as StaffRole }
}

import {packageDemo} from './packageDemo.ts'
export function demoAuth({ lifetimeSeconds = lifetime, now = Date.now } = {}): Plugin {
  return {
    name: 'sonlokma-local-demo-auth',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root
      const { tables, staff, asOf } = loadDemoData(root)
      const bridge=packageDemo(root,tables)
      const rfm=createRfm(tables)
      server.middlewares.use('/sonlokma-web-main/', (req,res,next)=>{
        const file=(req.url??'').split('?')[0].replace(/^\//,'')
        if(/^js\/[a-z-]+\.js$/.test(file)&&file!=='js/config.js'){
          try{
            const js=readFileSync(resolve(root,'sonlokma-web-main',file))
            res.setHeader('Content-Type','text/javascript; charset=utf-8')
            return res.end(js)
          }catch{res.statusCode=404;return res.end()}
        }
        if(file==='js/config.js'){
          res.setHeader('Content-Type','text/javascript')
          return res.end('export const supabaseConfig={publicCatalogOnly:true,membershipEnabled:false};')
        }
        if(/^(index|firsatlar|paket|hakkimizda|iletisim|hesabim|siparis-sonucu)\.html$/.test(file)||/^data\/(urunler|isletmeler|universiteler|katalog-yerel|anasayfa-dokular|bandirma-osm)\.(js|json)$/.test(file)){
          try{
            res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript')
            return res.end(readFileSync(resolve(root,'sonlokma-web-main',file)))
          }catch{res.statusCode=404;return res.end()}
        }
        next()
      })
      const support = createSupport(root,tables,staff,now,asOf)
      let suspended = createSuspended(support.tables(),asOf)
      const campaignChanges = createCampaignChanges(root,tables,now,asOf,staff)
      const marketing = createMarketing(tables,campaignChanges,asOf,rfm,staff)
      const analytics=createAnalytics(tables,rfm,asOf,marketing.attributed)
      const predictions=createPredictions(tables,rfm,asOf)
      const olap=createOlap(tables,asOf,support.analysisRows)
      const scenarios=createScenarios(olap,marketing,predictions,support.analysisRows,asOf)
      const reservationChanges = createReservationChanges(root,tables,now,asOf)
      const businessChanges = createBusinessChanges(root, tables, now)
      const studentChanges = createStudentChanges(root, tables, now)
      let reservations = createReservations(support.tables(),reservationChanges,asOf)
      let businesses = createBusinesses(support.tables(),businessChanges,asOf)
      let students = createStudents(support.tables(),studentChanges,asOf,rfm)
      let readOverview = createOverview(support.tables(),asOf)
      function refreshSupportRelations(){
        suspended = createSuspended(support.tables(),asOf)
        reservations = createReservations(support.tables(),reservationChanges,asOf)
        businesses = createBusinesses(support.tables(),businessChanges,asOf)
        students = createStudents(support.tables(),studentChanges,asOf,rfm)
        readOverview = createOverview(support.tables(),asOf)
      }
      const identity = demoIdentity(root, staff)
      const auditPath = resolve(demoDirectory(root), 'audit.jsonl')
      const sessions = new Map<string, { staffId: string; expiresAt: number }>()
      function audit(action: string, profile: Staff) {
        appendFileSync(auditPath, JSON.stringify({ action, staff_id: profile.id, occurred_at: new Date(now()).toISOString() }) + '\n', { mode: 0o600 })
      }
      let attempts = 0
      let windowStarted = 0

      server.middlewares.use('/api/demo', async (req, res) => {
        const host = req.headers.host ?? ''
        if (!loopback.has(req.socket.remoteAddress ?? '') || !localHost.test(host)) {
          return reply(res, 403, { error: 'Demo girişi yalnız yerel ortamda kullanılabilir.' })
        }
        if (req.method === 'POST' && req.headers.origin !== 'http://' + host) {
          return reply(res, 403, { error: 'İstek kaynağı doğrulanamadı.' })
        }

        const url = new URL(req.url ?? '/', 'http://' + host)
        const time = now()
        for (const [key, session] of sessions) if (session.expiresAt <= time) sessions.delete(key)
        const token = req.headers.cookie?.split(';').map(part => part.trim())
          .find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
        const session = token ? sessions.get(token) : undefined
        const setCookie = (value: string, age: number) => res.setHeader('Set-Cookie',
          cookieName + '=' + value + '; Path=/api/demo; HttpOnly; SameSite=Strict; Max-Age=' + age)

        try {
          const profile = session && identity.get(session.staffId)
          if(url.pathname==='/packages'){
            if(req.method==='GET')return reply(res,200,bridge.view())
            if(req.method==='POST'){
              const body=await jsonBody(req)
              if(body && bridge.update(body.kind,body.id))return reply(res,200,{ok:true})
            }
            return reply(res,400,{error:'Geçersiz paket seçimi'})
          }
          if (req.method === 'GET' && url.pathname === '/accounts') return reply(res, 200, { accounts: identity.emails() })
          if (req.method === 'POST' && url.pathname === '/login') {
            if (time - windowStarted >= 60_000) {
              windowStarted = time
              attempts = 0
            }
            if (++attempts > 30) return reply(res, 429, { error: 'Çok fazla deneme yapıldı. Bir dakika sonra tekrar deneyin.' })
            const data = await credentials(req)
            if (!data) return reply(res, 400, { error: 'Rol, e-posta ve şifre alanlarını kontrol edin.' })
            const account = await identity.verify(data.email, data.password)
            if (!account) return reply(res, 401, { error: 'E-posta veya şifre hatalı.' })
            if (!account.active) return reply(res, 403, { error: 'Personel hesabı etkin değil.' })
            if (account.role !== data.role) {
              return reply(res, 403, { error: 'Bu hesap seçtiğiniz role ait değil. Hesabınıza uygun rolü seçin.' })
            }
            audit('login', account)
            if (token) sessions.delete(token)
            const next = randomBytes(32).toString('hex')
            sessions.set(next, { staffId: account.id, expiresAt: now() + lifetimeSeconds * 1000 })
            setCookie(next, lifetimeSeconds)
            return reply(res, 200, sessionView(account))
          }

          if (req.method === 'POST' && url.pathname === '/logout') {
            if (profile) audit('logout', profile)
            if (token) sessions.delete(token)
            setCookie('', 0)
            return reply(res, 200, {})
          }

          if (!profile?.active) return reply(res, 401, { error: 'Oturum sona erdi. Yeniden giriş yapın.' })
          if (req.method === 'GET' && url.pathname === '/session') return reply(res, 200, sessionView(profile))
          if (req.method === 'GET' && url.pathname === '/overview') {
            if (!permits(profile.role, '/', 'read')) return reply(res, 403, { error: 'Genel Bakış yetkisi gerekli.' })
            const overview = readOverview(profile, url.searchParams)
            return overview ? reply(res, 200, overview) : reply(res, 400, { error: 'Tarih aralığını veya filtreyi kontrol edin.' })
          }
          if(/^\/analytics\/(scenarios|olap)\//.test(url.pathname)){
            if(!permits(profile.role,'/analitik','read'))return reply(res,403,{error:'Analitik yetkisi gerekli.'})
            const path=url.pathname
            if(path==='/analytics/scenarios/templates'&&req.method==='GET'){
              return reply(res,200,{templates:scenarioAccess(profile.role).map(id=>({id,label:scenarioNames[id],
                inputs:scenarioInputs[id].filter(input=>profile.role==='ADMIN'||!['aov','cost'].includes(input.key))}))})
            }
            if(path==='/analytics/olap/metadata'&&req.method==='GET')return reply(res,200,olap.metadata(profile))
            if(path==='/analytics/scenarios/baseline'&&req.method==='GET'){
              const result=scenarios.run(profile,{scenario:url.searchParams.get('scenario')??scenarioAccess(profile.role)[0],values:{},
                from:url.searchParams.get('from')??undefined,to:url.searchParams.get('to')??undefined})
              return reply(res,result.status,result.result??{error:result.error})
            }
            if(req.method==='POST'&&['/analytics/scenarios/calculate','/analytics/scenarios/compare'].includes(path)){
              const body=await jsonBody(req,8192),result=scenarios.run(profile,body)
              if(!result.result)return reply(res,result.status,{error:result.error})
              if(path.endsWith('/calculate'))return reply(res,200,result.result)
              const variant=body?.scenario as Scenario
              const keys=scenarioInputs[variant].map(row=>row.key)
              const base=Object.fromEntries(Object.entries(result.result.assumptions.values).map(([key,value])=>
                [key,['discount','lift','conversion','noShow','cancellation','gifts','improvement','cost'].includes(key)?0:key==='rate'?15:value]))
              const conservative={...base,...Object.fromEntries(Object.entries(result.result.assumptions.values)
                .filter(([key])=>keys.includes(key)&&['discount','lift','conversion','noShow','cancellation','gifts','improvement'].includes(key))
                .map(([key,value])=>[key,Math.trunc(value/2)]))}
              const first=scenarios.run(profile,{...body,values:base}),second=scenarios.run(profile,{...body,values:conservative})
              if(!first.result||!second.result)return reply(res,422,{error:'Karşılaştırma varsayımları hesaplanamadı.'})
              return reply(res,200,{runs:[first.result,second.result,result.result]})
            }
            if(req.method==='POST'&&['/analytics/olap/query','/analytics/olap/drilldown','/analytics/olap/export'].includes(path)){
              if(path.endsWith('/export')&&!permits(profile.role,'/analitik','export'))return reply(res,403,{error:'Dışa aktarma yetkisi gerekli.'})
              const result=olap.query(profile,await jsonBody(req,8192))
              if(!result.result)return reply(res,result.status,{error:result.error})
              if(!path.endsWith('/export'))return reply(res,200,result.result)
              const cell=(value:unknown)=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'
              const keys=Object.keys(result.result.total)
              const csv=[['Satır','Sütun','Katman',...keys],...result.result.cells.map(row=>[row.row,row.column,row.depth,...keys.map(key=>row.values[key])])]
                .map(row=>row.map(cell).join(';')).join('\r\n')
              res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Cache-Control':'no-store','Content-Disposition':'attachment; filename="sonlokma-olap.csv"'})
              return res.end('\uFEFF'+csv)
            }
            return reply(res,404,{error:'Analitik işlemi bulunamadı.'})
          }
          if(url.pathname.startsWith('/analytics/predictions/')||url.pathname==='/analytics/recommendations'||url.pathname==='/analytics/models/performance'){
            if(req.method!=='GET'||!permits(profile.role,'/analitik','read'))return reply(res,403,{error:'Analitik erişimi reddedildi.'})
            const path=url.pathname
            if(path==='/analytics/predictions/service'&&profile.role!=='MARKETING'){
              const service=support.risk(profile)
              return service?reply(res,200,service):reply(res,403,{error:'Hizmet kapsamı gerekli.'})
            }
            if(path==='/analytics/recommendations'){
              const opportunities=profile.role==='SUPPORT'?[]:marketing.overview(profile,new URLSearchParams())?.opportunities??[]
              const available=profile.role==='SUPPORT'?0:suspended.overview(profile,new URLSearchParams())?.metrics.find(row=>row.key==='published')?.value??0
              return reply(res,200,predictions.recommendations(profile,support.risk(profile),opportunities,available))
            }
            if(profile.role==='SUPPORT'||path.endsWith('/service')||(path.endsWith('/performance')&&profile.role!=='ADMIN'))
              return reply(res,403,{error:'Bu tahmin kapsamına erişilemez.'})
            if(path.endsWith('/churn'))return reply(res,200,predictions.churn(profile))
            if(!path.endsWith('/demand')&&!path.endsWith('/performance'))return reply(res,404,{error:'Tahmin bulunamadı.'})
            const result=predictions.demand(url.searchParams)
            if(!result)return reply(res,400,{error:'Tahmin filtresini kontrol edin.'})
            return reply(res,200,profile.role==='ADMIN'?result:{...result,methods:[]})
          }
          if(url.pathname==='/analytics/overview'||url.pathname==='/analytics/rfm/members'){
            if(req.method!=='GET'||profile.role==='SUPPORT'||!permits(profile.role,'/analitik','read'))
              return reply(res,403,{error:'Müşteri analitiği erişimi reddedildi.'})
            const members=url.pathname.endsWith('/members')
            if(members&&profile.role!=='ADMIN')return reply(res,403,{error:'Öğrenci ayrıntı yetkisi gerekli.'})
            const result=members?analytics.members(profile,url.searchParams):analytics(profile,url.searchParams)
            return result?reply(res,200,result):reply(res,400,{error:'Analiz dönemini veya filtreleri kontrol edin.'})
          }
          if (/^\/suspended(?:\/|$)/.test(url.pathname)) {
            if(!permits(profile.role,'/askida-paket','read')||req.method!=='GET')
              return reply(res,403,{error:'Askıda paket işlemi reddedildi.'})
            const path=url.pathname.slice('/suspended'.length)
            const match=/^\/(volunteers|packages)(?:\/([a-f0-9-]{36}))?$/.exec(path)
            if(path==='/overview'){
              const result=suspended.overview(profile,url.searchParams)
              return result?reply(res,200,result):reply(res,400,{error:'Dönemi veya ölçeği kontrol edin.'})
            }
            if(!match)return reply(res,404,{error:'Askıda paket kaydı bulunamadı.'})
            const volunteers=match[1]==='volunteers', id=match[2]
            if(volunteers?profile.role!=='ADMIN':profile.role==='MARKETING')
              return reply(res,403,{error:'Bu kayıt kapsamına erişilemez.'})
            const result=volunteers?(id?suspended.detailVolunteer(profile,id,url.searchParams):suspended.listVolunteers(profile,url.searchParams)):
              (id?suspended.detailPackage(profile,id,url.searchParams):suspended.listPackages(profile,url.searchParams))
            return result?reply(res,200,result):reply(res,id?404:400,{error:'Kayıt veya filtre bulunamadı.'})
          }
          if (/^\/support(?:\/|$)/.test(url.pathname)) {
            const route='/musteri-hizmetleri'
            if(!permits(profile.role,route,'read'))return reply(res,403,{error:'Müşteri Hizmetleri erişimi reddedildi.'})
            const path=url.pathname.slice('/support'.length)
            if(req.method==='GET'&&(path==='/overview'||path==='/tickets')){
              const result=path==='/overview'?support.overview(profile,url.searchParams):support.list(profile,url.searchParams)
              return result?reply(res,200,result):reply(res,400,{error:'Destek filtrelerini kontrol edin.'})
            }
            const match=/^\/tickets\/([a-f0-9-]{36})(?:\/(timeline|respond|assign|transition|review-complaint|propose-compensation|decide-compensation))?$/.exec(path)
            if(req.method==='GET'&&match&&(!match[2]||match[2]==='timeline')){
              const result=support.detail(profile,match[1],url.searchParams)
              return result?reply(res,200,match[2]?result.history:result):reply(res,404,{error:'Talep bulunamadı.'})
            }
            if(req.method==='POST'&&match?.[2]&&match[2]!=='timeline'){
              const action=match[2]
              const grant=['review-complaint','decide-compensation'].includes(action)?'approve':
                ['respond','propose-compensation'].includes(action)?'create':'update'
              if(!permits(profile.role,route,grant)||(action==='assign'&&profile.role!=='ADMIN'))return reply(res,403,{error:'Destek işlemi reddedildi.'})
              const result=support.apply(profile,match[1],action,await jsonBody(req,8192),id=>identity.get(id))
              if(result.status===200)refreshSupportRelations()
              return reply(res,result.status,result.error?{error:result.error}:{id:result.id})
            }
            return reply(res,404,{error:'Destek işlemi bulunamadı.'})
          }
          if (/^\/marketing(?:\/|$)/.test(url.pathname)) {
            if (!permits(profile.role,'/pazarlama','read')) return reply(res,403,{error:'Pazarlama erişimi reddedildi.'})
            const path = url.pathname.slice('/marketing'.length)
            if (req.method === 'GET' && (path === '/overview' || path === '/campaigns')) {
              const result = path === '/overview' ? marketing.overview(profile,url.searchParams) : marketing.list(profile,url.searchParams)
              return result ? reply(res,200,result) : reply(res,400,{error:'Kampanya filtrelerini kontrol edin.'})
            }
            if (req.method === 'POST' && path === '/audience-preview') {
              const result = marketing.audience(await jsonBody(req))
              return result ? reply(res,200,result) : reply(res,400,{error:'Kanal ve segment filtrelerini kontrol edin.'})
            }
            const match = /^\/campaigns\/([a-f0-9-]{36})(?:\/(edit|submit|approve|reject|request-changes|schedule|archive))?$/.exec(path)
            if (req.method === 'GET' && match && !match[2]) {
              const result = marketing.detail(profile,match[1],url.searchParams)
              return result ? reply(res,200,result) : reply(res,404,{error:'Kampanya bulunamadı.'})
            }
            if (req.method === 'POST' && (path === '/campaigns' || match?.[2])) {
              const action = match?.[2] ?? 'create'
              const permission = action === 'create' ? 'create' : action === 'archive' ? 'archive' :
                ['approve','reject','request-changes','schedule'].includes(action) ? 'approve' : 'update'
              if (!permits(profile.role,'/pazarlama',permission)) return reply(res,403,{error:'Kampanya eylemi reddedildi.'})
              const data = await jsonBody(req, 8192)
              const id = match?.[1] ?? data?.id
              if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
                return reply(res,400,{error:'Geçerli kampanya isteği gerekli.'})
              const result = campaignChanges.apply(profile,action,id,data,marketing.eligible)
              return reply(res,result.status,result.error ? {error:result.error} : {id:result.id})
            }
            return reply(res,404,{error:'Pazarlama işlemi bulunamadı.'})
          }
          const reservationChange = /^\/reservations\/([a-f0-9-]{36})\/change$/.exec(url.pathname)?.[1]
          if (req.method === 'POST' && reservationChange) {
            if (profile.role !== 'ADMIN' || !permits(profile.role, '/rezervasyonlar', 'update'))
              return reply(res,403,{error:'Rezervasyon değişikliği için yönetici yetkisi gerekli.'})
            const result = reservationChanges.apply(profile,reservationChange,await jsonBody(req))
            return reply(res,result.status,result.error?{error:result.error}:{ok:true})
          }
          if (req.method === 'GET' && /^\/reservations(?:\/|$)/.test(url.pathname)) {
            if (!permits(profile.role,'/rezervasyonlar','read')) return reply(res,403,{error:'Rezervasyon erişimi reddedildi.'})
            if (url.pathname === '/reservations/overview') {
              const result = reservations.overview(profile,url.searchParams)
              return result?reply(res,200,result):reply(res,400,{error:'Tarih veya filtre geçersiz.'})
            }
            if (profile.role === 'MARKETING') return reply(res,403,{error:'Bu rol için yalnız toplu rezervasyon analizi açıktır.'})
            if (url.pathname === '/reservations') {
              const result = reservations.list(profile,url.searchParams)
              return result?reply(res,200,result):reply(res,400,{error:'Liste filtrelerini kontrol edin.'})
            }
            const id = /^\/reservations\/([a-f0-9-]{36})$/.exec(url.pathname)?.[1]
            const result = id && reservations.profile(profile,id,url.searchParams)
            return result?reply(res,200,result):reply(res,404,{error:'Rezervasyon bulunamadı.'})
          }
          const businessChange = /^\/businesses\/([a-f0-9-]{36})\/change$/.exec(url.pathname)?.[1]
          if (req.method === 'POST' && businessChange) {
            if (profile.role !== 'ADMIN') return reply(res, 403, { error: 'İşletme yönetim yetkisi gerekli.' })
            const body = await jsonBody(req)
            const action = body?.action === 'archive' || body?.action === 'restore' ? 'archive' : 'update'
            if (!permits(profile.role, '/isletmeler', action)) return reply(res, 403, { error: 'İşletme yönetim yetkisi gerekli.' })
            const result = businessChanges.apply(profile, businessChange, body)
            return reply(res, result.status, result.error ? { error: result.error } : { ok: true })
          }
          if (req.method === 'GET' && /^\/businesses(?:\/|$)/.test(url.pathname)) {
            if (!permits(profile.role, '/isletmeler', 'read')) return reply(res, 403, { error: 'İşletme erişimi reddedildi.' })
            if (url.pathname === '/businesses/overview' || url.pathname === '/businesses') {
              const result = url.pathname.endsWith('/overview') ? businesses.overview(profile, url.searchParams) :
                businesses.list(profile, url.searchParams)
              return result ? reply(res, 200, result) : reply(res, 400, { error: 'Tarih aralığı veya işletme filtresi geçersiz.' })
            }
            const id = /^\/businesses\/([a-f0-9-]{36})$/.exec(url.pathname)?.[1]
            const result = id && businesses.profile(profile, id, url.searchParams)
            return result ? reply(res, 200, result) : reply(res, 404, { error: 'İşletme bulunamadı.' })
          }
          const changeId = /^\/students\/([a-f0-9-]{36})\/change$/.exec(url.pathname)?.[1]
          if (req.method === 'POST' && changeId) {
            if (profile.role !== 'ADMIN') return reply(res, 403, { error: 'Öğrenci düzenleme yetkisi gerekli.' })
            const body = await jsonBody(req)
            const action = body?.action === 'archive' || body?.action === 'restore' ? 'archive' : 'update'
            if (!permits(profile.role, '/ogrenciler', action)) return reply(res, 403, { error: 'Öğrenci düzenleme yetkisi gerekli.' })
            const result = studentChanges.apply(profile, changeId, body)
            return reply(res, result.status, result.error ? { error: result.error } : { ok: true })
          }
          if (req.method === 'GET' && /^\/students(?:\/|$)/.test(url.pathname)) {
            const action = url.pathname === '/students/export' ? 'export' : 'read'
            if (!permits(profile.role, '/ogrenciler', action)) return reply(res, 403, { error: 'Öğrenci erişimi reddedildi.' })
            if (action === 'export') {
              const csv = students.exportSummary(profile, url.searchParams)
              if (!csv) return reply(res, 400, { error: 'Filtreyi kontrol edin.' })
              audit('student-summary-export', profile)
              res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
                'Content-Disposition': 'attachment; filename="sonlokma-ogrenci-ozeti.csv"' })
              return res.end(csv)
            }
            if (url.pathname === '/students/overview') {
              const result = students.overview(profile, url.searchParams)
              return result ? reply(res, 200, result) : reply(res, 400, { error: 'Tarih aralığını veya filtreyi kontrol edin.' })
            }
            if (profile.role === 'MARKETING') return reply(res, 403, { error: 'Bu rol için yalnız toplu öğrenci verisi açıktır.' })
            if (url.pathname === '/students') {
              const result = students.list(profile, url.searchParams)
              return result ? reply(res, 200, result) : reply(res, 400, { error: 'Tarih aralığını veya filtreyi kontrol edin.' })
            }
            const id = /^\/students\/([a-f0-9-]{36})$/.exec(url.pathname)?.[1]
            const result = id && students.profile(profile, id, url.searchParams)
            return result ? reply(res, 200, result) : reply(res, 404, { error: 'Öğrenci bulunamadı.' })
          }
          if (req.method === 'GET' && url.pathname === '/access') {
            const path = url.searchParams.get('path') ?? ''
            const action = url.searchParams.get('action') ?? 'read'
            if (!permits(profile.role, path, action)) return reply(res, 403, { error: 'Bu işlem için yetkiniz yok.' })
            return reply(res, 200, { permitted: true })
          }
          if (url.pathname === '/suspended/manual-assignment' || url.pathname === '/export/contacts') {
            return reply(res, 403, { error: 'Bu işlem personel hesaplarına kapalıdır.' })
          }
          const [, area, resource, id] = url.pathname.split('/')
          if (req.method === 'GET' && area === 'records' && resource && id) {
            const record = readRecord(support.tables(), profile, resource, id)
            return record ? reply(res, 200, { record }) : reply(res, 404, { error: 'Kayıt bulunamadı.' })
          }
          if (req.method === 'GET' && url.pathname === '/audit') {
            if (profile.role !== 'ADMIN') return reply(res, 403, { error: 'Denetim kaydı yetkisi gerekli.' })
            return reply(res, 200, { events: readFileSync(auditPath, 'utf8').trim().split('\n').filter(Boolean).map(line => {
              const { action, staff_id, occurred_at } = JSON.parse(line)
              return { action, staff_id, occurred_at, staffLabel:staff.get(staff_id)?.name??'Personel' }
            }) })
          }
          return reply(res, 404, { error: 'İşlem bulunamadı.' })
        } catch {
          return reply(res, 500, { error: 'Demo oturumu işlenemedi. Yeniden deneyin.' })
        }
      })
    },
  }
}
