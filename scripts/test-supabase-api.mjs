
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createSupabaseApi } from '../server/supabaseAuth.ts'

const env = {
  CRM_APP_ORIGIN: 'http://localhost:5173',
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
}
let now = 100000
let role = 'ADMIN'
let revision = 'v1'
let active = true
let upstream = true
let refreshes = 0
let sunum = false
let summaryReady = false
let overviewFailure = ''
const staffId='60000000-0000-4000-8000-000000000001'
const tokens = { access_token:'test-access',refresh_token:'test-refresh',expires_in:60 }
const mock = async (url,options) => {
  if(!upstream) throw Error('offline')
  if(url.pathname==='/auth/v1/token'){
    if(url.searchParams.get('grant_type')==='refresh_token') refreshes++
    return Response.json(tokens)
  }
  assert.equal(options.headers.Authorization,'Bearer '+tokens.access_token)
  if(url.pathname==='/auth/v1/user')return Response.json({id:sunum?staffId:'synthetic-auth-id'})
  if(url.pathname==='/auth/v1/logout')return new Response(null,{status:204})
  if(url.pathname.endsWith('staff_session')||url.pathname.endsWith('sunum_staff')) return Response.json(active ?
    {id:staffId,name:'Sentetik test',role,revision} : null)
  if(url.pathname.endsWith('sunum_marketing_module')){
    assert.equal(role,'MARKETING')
    if(!summaryReady)return Response.json({code:'PGRST202'},{status:404})
    return Response.json(JSON.parse(options.body).p_area==='capabilities'?{ready:true}:{period:'Tarihsel arşiv',blocks:[]})
  }
  if(url.pathname.endsWith('sunum_marketing_overview')){
    if(overviewFailure==='timeout')return Response.json({code:'57014'},{status:500})
    if(overviewFailure==='json')return new Response('not json')
    return Response.json({from:'2026-10-01',to:'2026-10-31',asOf:'2026-11-01T00:00:00+03:00',
      active:20,first:8,repeat:6,categories:[],synthetic:true})
  }
  if(url.pathname.endsWith('sunum_marketing_web_month')){
    assert.equal(role,'MARKETING')
    return Response.json({from:'2026-11-01',to:'2026-11-30',bookings:null,delivered:null})
  }
  throw Error('Unexpected upstream request')
}
let api=createSupabaseApi(env,()=>now,mock)
assert.throws(()=>createSupabaseApi({...env,SUPABASE_URL:'https://example.com'},()=>now,mock))
let cookie=''
const call = async (path,body,origin=env.CRM_APP_ORIGIN) => {
  const req=Object.assign(Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]),{
    method:body===undefined?'GET':'POST',
    url:'/api/demo/'+path,
    headers:{host:'localhost:5173',origin,cookie,'content-type':'application/json'},
    socket:{remoteAddress:'127.0.0.1'},
  })
  let status
  let result
  const res={
    setHeader(name,value){
      if(name==='Set-Cookie')cookie=value.split(';')[0]
      assert.doesNotMatch(value,/test-access|test-refresh/)
    },
    writeHead(value){status=value},
    end(value){result=JSON.parse(value)},
  }
  await api(req,res,()=>assert.fail('API middleware failed to handle request'))
  return {status,result}
}
const login = (chosen=role) => call('login',{email:'fixture@example.invalid',password:'test fixture only',role:chosen})
assert.equal((await call('session')).status,401)
assert.equal((await call('accounts')).status,404)
assert.equal((await call('login',{},'https://other.invalid')).status,403)
assert.equal((await login('SUPPORT')).status,401)
assert.equal((await login()).status,200)
now+=50000
assert.equal((await call('session')).status,200)
assert.equal(refreshes,1)
assert.equal((await call('finance')).status,503)
upstream=false
assert.equal((await call('session')).status,503)
upstream=true
revision='v2'
assert.equal((await call('session')).status,401)
assert.equal((await login()).status,200)
active=false
assert.equal((await call('session')).status,401)
assert.equal((await login()).status,401)
active=true
role='MARKETING'
assert.equal((await login()).status,200)
assert.equal((await call('analytics/olap/query',{})).status,403)
assert.equal((await call('persistent/support/60000000-0000-4000-8000-000000000001')).status,403)
now+=8*60*60*1000+1
assert.equal((await call('session')).status,401)
assert.equal((await login()).status,200)
assert.equal((await call('logout',{})).status,200)
assert.equal((await call('session')).status,401)
console.log('PASS · Bağlantı kapısı, rol eşleşmesi, oturum yenileme ve iptal, bağlantı hatası, API ve OLAP erişimi')
sunum=true
api=createSupabaseApi({...env,CRM_SUPABASE_CONTRACT:'sunum'},()=>now,mock)
assert.deepEqual((await login()).result.allowedPaths,['/','/pazarlama'])
assert.equal((await call('students/overview')).status,403)
assert.equal((await call('students/aggregate')).status,503)
summaryReady=true
assert.ok((await call('session')).result.allowedPaths.includes('/ogrenciler'))
assert.equal((await call('students/aggregate')).status,200)
assert.equal((await call('students/aggregate?from=2026-01-01')).status,400)
assert.equal((await call('students/export')).status,403)
assert.equal((await call('overview')).status,200)
overviewFailure='timeout'
assert.equal((await call('overview')).status,504)
overviewFailure='json'
assert.equal((await call('overview')).status,502)
assert.equal((await call('support/overview')).status,403)
assert.equal((await call('overview/web-month')).result.month.bookings,null)
assert.equal((await call('overview/web-month?from=2026-11-01')).status,400)
assert.equal((await call('marketing/campaigns/new',{})).status,403)
role='SUPPORT'
assert.deepEqual((await login()).result.allowedPaths,['/','/musteri-hizmetleri'])
assert.equal((await call('students/aggregate')).status,403)
assert.equal((await call('overview/web-month')).status,403)
assert.equal((await call('analytics/olap/query',{})).status,403)
console.log('PASS · Sunum menüsü, anonim modül özeti ve yetkisiz eylem retleri')
