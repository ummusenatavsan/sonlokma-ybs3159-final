
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { staffRoleLabels, staffRoles, type StaffRole } from '../src/domain/staffRoles.ts'
import { allowedPaths } from './demoPermissions.ts'
import { connectedArea,connectedRead,connectedReadAccess,marketingOverview,type Facts,type ConnectedMarketingFacts } from './connectedReads.ts'
import { connectedOperation } from './connectedOperations.ts'
import { mergeSunumSnapshot,mergeWebFeedback,type WebFeedback } from './sunumReads.ts'

export type SourceMode = 'demo' | 'supabase'
type Tokens = { access_token: string; refresh_token: string; expires_in: number }
type Profile = { id: string; name: string; role: StaffRole; revision: string }
type Session = { tokens: Tokens; role: StaffRole; revision: string; expiresAt: number; refreshAt: number; refreshing?: Promise<void> }

const cookie = 'sonlokma_staff'
const maxAge = 8 * 60 * 60
const unavailable = 'Supabase bağlantısı kurulamadı.'
const denied = 'Oturum geçersiz veya etkin personel yetkisi yok.'
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
class RpcConflict extends Error {
  readonly status:number
  constructor(status:number,message:string){super(message);this.status=status}
}

export function supabaseRepository(env: Record<string, string | undefined>, send = fetch) {
  const base = new URL(env.SUPABASE_URL ?? '')
  const key = env.SUPABASE_PUBLISHABLE_KEY
  const sunum = env.CRM_SUPABASE_CONTRACT === 'sunum'
  if(env.CRM_SUPABASE_CONTRACT && !sunum && env.CRM_SUPABASE_CONTRACT!=='relational')
    throw new Error('CRM_SUPABASE_CONTRACT geçersiz.')
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  if (base.username || base.password || base.search || base.hash || base.pathname !== '/' ||
      (base.protocol !== 'https:' && !(local && base.protocol === 'http:')) ||
      (!local && env.CRM_ALLOW_REMOTE !== 'true') || !key?.startsWith('sb_publishable_')) {
    throw new Error('Supabase yapılandırması geçersiz veya bağlantı izni kapalı.')
  }
  async function request<T>(path: string, body?: object, access?: string, optionalRpc=false,timeoutMs=optionalRpc?20000:8000): Promise<T | null> {
    const response = await send(new URL(path, base), {
      method: body === undefined ? 'GET' : 'POST',
      headers: { apikey: key!, 'Content-Type': 'application/json', ...(access ? { Authorization: 'Bearer ' + access } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    }).catch((error:unknown)=>{
      if(error instanceof Error&&error.name==='TimeoutError')
        throw new RpcConflict(504,'Supabase isteği zaman aşımına uğradı.')
      throw error
    })
    if(optionalRpc&&response.status===404){
      const failure=await response.json().catch(()=>null) as {code?:string}|null
      if(failure?.code==='PGRST202')return null
    }
    if (response.status === 401 || response.status === 403 || (path.startsWith('/auth/v1/token') && response.status === 400)) return null
    if(path.startsWith('/rest/v1/rpc/')&&[400,409,500,504].includes(response.status)){
      const failure=await response.json().catch(()=>null) as {code?:string}|null
      if(failure?.code==='57014'||response.status===504)
        throw new RpcConflict(504,'Veritabanı sorgusu zaman aşımına uğradı.')
      if(failure?.code==='22023')throw new RpcConflict(400,'İşlem bilgilerini veya veri kaynağı kapsamını kontrol edin.')
      if(failure?.code==='23514'||failure?.code==='23505'||failure?.code==='40001')
        throw new RpcConflict(409,'Durum, izinli hedef kitle veya kaynak kanıtı işleme uygun değil. Kaydı yenileyin.')
    }
    if (!response.ok) throw new Error(unavailable)
    return response.status === 204 ? null : await response.json().catch(()=>{
      throw new RpcConflict(502,'Supabase beklenen JSON yanıtını döndürmedi.')
    }) as T
  }
  const rpc = <T>(name: string, access: string, input: object = {}) => request<T>('/rest/v1/rpc/sonlokma_' + name, input, access)
  return {
    sunum,
    login: (email: string, password: string) => request<Tokens>('/auth/v1/token?grant_type=password', { email, password }),
    refresh: (refresh_token: string) => request<Tokens>('/auth/v1/token?grant_type=refresh_token', { refresh_token }),
    logout: (access: string) => request('/auth/v1/logout?scope=local', {}, access),
    async profile(access: string) {
      const user = await request<{ id: string }>('/auth/v1/user', undefined, access)
      if (!user?.id) return null
      const who = await rpc<Profile>(sunum?'sunum_staff':'staff_session', access)
      if(!who || !uuid.test(who.id) || !staffRoles.includes(who.role) || typeof who.revision !== 'string')return null
      if(sunum && who.id!==user.id)return null
      return {...who,name:staffRoleLabels[who.role]}
    },
    supportCase: (access: string, id: string) => rpc('support_case', access, { p_ticket: id }),
    async moduleFacts(access:string,area:string,role:StaffRole) {
      if(!sunum)return rpc<Facts>('module_facts',access,{p_area:area})
      if(role!=='ADMIN'){
        const facts=await rpc<Facts>('sunum_scoped_facts',access,{p_area:area})
        if(!facts)return null
        if(role==='SUPPORT'){
          const scoped={...facts,supportReplyEvidence:Array.isArray(facts.tables.support_first_replies)}
          const feedback=await request<WebFeedback>('/rest/v1/rpc/sonlokma_sunum_web_feedback',{},access,true)
          return feedback?mergeWebFeedback(scoped,feedback,'SUPPORT'):scoped
        }
        try {
          const performance=await request<Facts['campaignPerformance']>('/rest/v1/rpc/sonlokma_sunum_campaign_performance',{},access,true)
          return performance?{...facts,campaignPerformance:performance}:{...facts,campaignPerformance:[],campaignPerformanceError:true}
        } catch {
          return {...facts,campaignPerformance:[],campaignPerformanceError:true}
        }
      }
      const result=await rpc<Parameters<typeof mergeSunumSnapshot>[0]>('sunum_snapshot',access)
      if(!result)return null
      const facts=mergeSunumSnapshot(result)
      if(!['overview','support','reservations','businesses'].includes(area))return facts
      const feedback=await request<WebFeedback>('/rest/v1/rpc/sonlokma_sunum_web_feedback',{},access,true)
      return feedback?mergeWebFeedback(facts,feedback,'ADMIN'):facts
    },
    marketingOverview: (access:string) => sunum?
      request<ConnectedMarketingFacts>('/rest/v1/rpc/sonlokma_sunum_marketing_overview',{},access,false,20000):
      rpc<ConnectedMarketingFacts>('marketing_overview',access),
    operation: (access:string,name:string,input:object) => rpc<unknown>(name,access,input),
    marketingModule: (access:string,area:string) =>
      request<{ready?:boolean}>('/rest/v1/rpc/sonlokma_sunum_marketing_module',{p_area:area},access,true),
    marketingWebMonth: (access:string) =>
      request<{from:string;to:string;bookings:number|null;delivered:number|null}>(
        '/rest/v1/rpc/sonlokma_sunum_marketing_web_month',{},access,true),
    supportReply: (access: string, id: string, requestId: string, message: string) =>
      rpc('support_reply', access, { p_ticket: id, p_request: requestId, p_message: message }),
  }
}

async function jsonBody(req: IncomingMessage) {
  if (!req.headers['content-type']?.startsWith('application/json')) return null
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk)
    size += bytes.length
    if (size > 8192) return null
    chunks.push(bytes)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return null }
}

export function createSupabaseApi(env: Record<string, string | undefined>, now = Date.now, send = fetch) {
  const origin = new URL(env.CRM_APP_ORIGIN ?? '')
  const secure = origin.protocol === 'https:'
  if (origin.href !== origin.origin + '/' || (!secure && !(origin.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)))) throw new Error('CRM_APP_ORIGIN geçersiz.')
  const source = supabaseRepository(env, send)
  const sessions = new Map<string, Session>()
  const attempts = new Map<string, { count: number; until: number }>()
  const setCookie = (res: ServerResponse, id: string, age: number) => res.setHeader('Set-Cookie',
    cookie + '=' + id + '; Path=/; Max-Age=' + age + '; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : ''))
  const reply = (res: ServerResponse, status: number, body: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(body))
  }
  const view = async (who: Profile,access:string) => {
    const scopedMarketing=source.sunum&&who.role==='MARKETING'
    const summaries=scopedMarketing&&(await source.marketingModule(access,'capabilities'))?.ready===true
    const paths=source.sunum&&who.role==='SUPPORT'?['/','/musteri-hizmetleri']:
      scopedMarketing&&!summaries?['/','/pazarlama']:allowedPaths(who.role)
    return {mode:'supabase',sunum:source.sunum,name:staffRoleLabels[who.role],role:who.role,allowedPaths:paths,
    overview: who.role === 'ADMIN' ? { metrics: ['K01','K02','K03','K04','K05','K06','K07','K08'], charts: ['G01','G02','G03','G04','G05'] } :
      who.role === 'MARKETING' ? { metrics: ['K03','K04','K07'], charts: ['G02','G03'] } : { metrics: ['K08'], charts: ['G04'] } }
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    if (!path.startsWith('/api/demo/')) return next()
    const action = path.slice('/api/demo/'.length)
    if (req.headers.host !== origin.host || (req.method !== 'GET' && req.headers.origin !== origin.origin)) {
      return reply(res,403,{ error: 'İstek kaynağı doğrulanamadı.' })
    }
    if (action === 'accounts') return reply(res,404,{ error: 'Uç bulunamadı.' })
    const id = (req.headers.cookie ?? '').match(/(?:^|;\s*)sonlokma_staff=([a-f0-9]{64})(?:;|$)/)?.[1] ?? ''
    try {
      if (action === 'login' && req.method === 'POST') {
        for (const [address, attempt] of attempts) if (attempt.until <= now()) attempts.delete(address)
        for (const [token, session] of sessions) if (session.expiresAt <= now()) sessions.delete(token)
        const remote = req.socket.remoteAddress ?? 'unknown'
        const entry = attempts.get(remote) ?? { count: 0, until: now() + 60000 }
        if (attempts.size >= 1024 && !attempts.has(remote) || entry.count >= 10 || sessions.size >= 2048) {
          return reply(res,429,{ error: 'Çok fazla giriş isteği. Daha sonra tekrar deneyin.' })
        }
        entry.count++
        attempts.set(remote,entry)
        const body = await jsonBody(req)
        if (typeof body?.email !== 'string' || body.email.length > 254 || typeof body.password !== 'string' ||
            !body.password || body.password.length > 256 || !staffRoles.includes(body.role)) {
          return reply(res,400,{ error: 'Giriş bilgilerini kontrol edin.' })
        }
        const tokens = await source.login(body.email.trim().toLowerCase(),body.password)
        const who = tokens ? await source.profile(tokens.access_token) : null
        if (!tokens || !who || who.role !== body.role) {
          if (tokens) await source.logout(tokens.access_token)
          return reply(res,401,{ error: who ? 'Seçilen rol hesabın kayıtlı rolüyle eşleşmiyor.' : denied })
        }
        const profileView=await view(who,tokens.access_token)
        const sessionId = randomBytes(32).toString('hex')
        sessions.delete(id)
        sessions.set(sessionId,{ tokens, role: who.role, revision: who.revision, expiresAt: now()+maxAge*1000,
          refreshAt: now()+tokens.expires_in*1000-15000 })
        setCookie(res,sessionId,maxAge)
        return reply(res,200,profileView)
      }
      const session = sessions.get(id)
      if (action === 'logout' && req.method === 'POST') {
        sessions.delete(id)
        setCookie(res,'',0)
        if (session) await source.logout(session.tokens.access_token)
        return reply(res,200,{ ok: true })
      }
      if (session && session.expiresAt > now()) {
        if (session.refreshAt <= now()) {
          session.refreshing ??= source.refresh(session.tokens.refresh_token).then(tokens => {
            if (!tokens) sessions.delete(id)
            else {
              session.tokens=tokens
              session.refreshAt=now()+tokens.expires_in*1000-15000
            }
          }).finally(() => {session.refreshing=undefined})
          await session.refreshing
        }
        if (sessions.has(id)) {
          const who = await source.profile(session.tokens.access_token)
          if (who?.role === session.role && who.revision === session.revision) {
            if (action === 'session' && req.method === 'GET') return reply(res,200,await view(who,session.tokens.access_token))
            if(source.sunum&&who.role!=='ADMIN'){
              const access=session.tokens.access_token
              if(who.role==='MARKETING'&&action==='overview/web-month'&&req.method==='GET'){
                if(url.search)return reply(res,400,{error:'Bu özet tamamlanmış takvim ayını kullanır.'})
                return reply(res,200,{month:await source.marketingWebMonth(access)})
              }
              const aggregate=/^(students|businesses|reservations|suspended|analytics)\/aggregate$/.exec(action)
              if(who.role==='MARKETING'&&aggregate&&req.method==='GET'){
                if(url.search)return reply(res,400,{error:'Bu özet sabit tarihsel kapsam kullanır.'})
                const result=await source.marketingModule(access,aggregate[1])
                return result?reply(res,200,result):reply(res,503,{error:'Toplu veri bağlantısı etkin değil.'})
              }
              const scoped=who.role==='MARKETING'?
                /^(overview|marketing\/(overview|campaigns(?:\/[a-f0-9-]+)?))$/:
                /^(overview|support\/(overview|tickets(?:\/[a-f0-9-]+(?:\/timeline)?)?))$/
              if(req.method!=='GET'||!scoped.test(action))return reply(res,403,{error:'Bu işlem için yetkiniz yok.'})
            }
            if (action.startsWith('analytics/olap/') && who.role === 'MARKETING') {
              return reply(res,403,{ error: 'Bağlantılı modda pazarlama OLAP sorguları gizlilik nedeniyle kapalı.' })
            }
            if(source.sunum && (action.startsWith('persistent/')||
                (req.method!=='GET'&&!/^analytics\/(olap\/(query|drilldown|export)|scenarios\/(calculate|compare))$/.test(action)))){
              return reply(res,503,{error:'SonLokma-Sunum için bu rol veya işlem sözleşmesi henüz doğrulanmadı.'})
            }
            const match = /^persistent\/support\/([a-f0-9-]+)(\/reply)?$/i.exec(action)
            if (match && uuid.test(match[1])) {
              if (!['ADMIN','SUPPORT'].includes(who.role)) return reply(res,403,{ error: 'İşleme izin verilmiyor.' })
              if (!match[2] && req.method === 'GET') {
                const result = await source.supportCase(session.tokens.access_token,match[1])
                return result ? reply(res,200,{ result }) : reply(res,404,{ error: 'Kayıt bulunamadı.' })
              }
              if (match[2] && req.method === 'POST') {
                const body = await jsonBody(req)
                if (typeof body?.requestId !== 'string' || !uuid.test(body.requestId) ||
                    typeof body.message !== 'string' || !body.message.trim() || body.message.length > 4000) {
                  return reply(res,400,{ error: 'Yanıt bilgilerini kontrol edin.' })
                }
                const result = await source.supportReply(session.tokens.access_token,match[1],body.requestId,body.message)
                return result ? reply(res,200,{ id: result }) : reply(res,403,{ error: 'İşleme izin verilmiyor.' })
              }
            }
            const area=connectedArea(action)
            if(area){
              const actor={...who,active:true}
              const access=session.tokens.access_token
              const body=req.method==='POST'?await jsonBody(req):undefined
              const operation=req.method==='POST'?connectedOperation(action,actor,body):undefined
              if(operation){
                if('error' in operation)return reply(res,operation.status,{error:operation.error})
                const result=await source.operation(access,operation.rpc,operation.input)
                return result==null?reply(res,403,{error:'Kayıt veya işlem kapsamı doğrulanamadı.'}):
                  reply(res,200,{ok:true,id:result})
              }
              const accessError=connectedReadAccess(area,action,actor)
              if(accessError&&typeof accessError.body!=='string')return reply(res,accessError.status,accessError.body)
              if(area==='overview'&&who.role==='MARKETING'&&req.method==='GET'){
                const facts=await source.marketingOverview(access)
                if(facts&&(!facts.from||!facts.to||!Number.isFinite(Date.parse(facts.asOf))||
                    ![facts.active,facts.first,facts.repeat].every(value=>value===null||Number.isSafeInteger(value)&&value>=0)||
                    (facts.categories!==null&&!Array.isArray(facts.categories)))){
                  return reply(res,502,{error:'Pazarlama özeti beklenen veri biçiminde değil.'})
                }
                return facts?reply(res,200,marketingOverview(source.sunum?{...facts,periodLabel:'Son tam tarihsel ay'}:facts)):
                  reply(res,403,{error:'Genel Bakış erişimi reddedildi.'})
              }
              const facts=await source.moduleFacts(access,area,who.role)
              if(!facts)return reply(res,403,{error:'Veri kapsamına erişilemiyor.'})
              const result=connectedRead(area,action,req.method,url.searchParams,body,actor,facts)
              if(source.sunum&&who.role==='SUPPORT'&&typeof result.body==='object'&&'actions' in result.body){
                return reply(res,result.status,{...result.body,actions:[],transitions:[]})
              }
              if(typeof result.body==='string'){
                res.writeHead(result.status,{'Content-Type':'text/csv; charset=utf-8','Cache-Control':'no-store',
                  'Content-Disposition':'attachment; filename="sonlokma-ozet.csv"'})
                return res.end(result.body)
              }
              return reply(res,result.status,result.body)
            }
            return reply(res,503,{ error: 'Bu işlev için Supabase veri uyarlaması henüz etkin değil.' })
          }
        }
      }
      sessions.delete(id)
      return reply(res,401,{ error: denied })
    } catch (error) {
      if(error instanceof RpcConflict)return reply(res,error.status,{error:error.message})
      return reply(res,503,{ error: unavailable })
    }
  }
}
