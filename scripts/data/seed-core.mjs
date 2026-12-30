import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const root = new URL('../../', import.meta.url)
export const HOUR = 3600000
export const DAY = 24 * HOUR
export const iso = value => value == null ? null : new Date(value).toISOString()
export const ms = value => new Date(value).getTime()
export const hash = value => createHash('sha256').update(value).digest('hex')
export const status = value => ({ noShow: 'no_show', inProgress: 'in_progress' })[value] ?? value
export const badge = total => total >= 15 ? 'sonlokma-elcisi' : total >= 8 ? 'dayanisma-dostu'
  : total >= 3 ? 'bilincli-tuketici' : 'yeni-kurtarici'
export const uuid = key => {
  const h = hash('sonlokma:' + key)
  return [h.slice(0,8), h.slice(8,12), '4' + h.slice(13,16), '8' + h.slice(17,20), h.slice(20,32)].join('-')
}
export const id = (table, key) => uuid(table + ':' + key)
export const read = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'))
export const defaults = {
  seed: 20261224, periodStart: '2026-01-01', periodEnd: '2026-12-24',
  analysisAsOf: '2026-12-24T12:00:00+03:00', timeZone: 'Europe/Istanbul',
  generatorVersion: '1.0.0', targetStudentCount: 800, targetReservationCount: 2500,
  targetVolunteerCount: 100, targetContributionCount: 300, targetCampaignCount: 8,
  targetSupportTicketCount: 200, targetInteractionCount: 800, targetCampaignEventCount: 1800,
  staffCounts: { ADMIN: 1, MARKETING: 2, SUPPORT: 3 }, slaClock: 'elapsed',
  rfmVersion: 'demo-rfm-1', rfmThresholds: { recency: [14,30,60,120], frequency: [1,2,3,5,8], monetary: [10000,25000,45000,70000] },
}
export const files = [
  ['main','data/SonLokma_Web_Veri_Seti.json','7483d5eb48b6833485b862e828643cd29b007754bc9938dad79990e69829f5db'],
  ['askida','data/SonLokma_Askida_Paket_Sentetik_Veri.json','2e658878c70668381369fc163e0c5a0c4a6c65c8e1da05ffffa09a4964c09d8d'],
]
export function readSources() {
  return Object.fromEntries(files.map(([key,path,expected]) => {
    const bytes = readFileSync(new URL(path,root))
    if (hash(bytes) !== expected) throw Error('Kaynak sağlama özeti uyuşmuyor: ' + path)
    return [key, JSON.parse(bytes.toString('utf8'))]
  }))
}
export function makeContext(params) {
  const tables = {}; const provenance = {}
  const cutoff = ms(params.analysisAsOf)
  const start = ms(params.periodStart + 'T00:00:00+03:00')
  const end = ms(params.periodEnd + 'T00:00:00+03:00') + DAY
  if (params.timeZone !== 'Europe/Istanbul' || !Number.isFinite(start) || !Number.isFinite(end) ||
      !Number.isFinite(cutoff) || cutoff < ms('2026-12-24T12:00:00+03:00') || cutoff < start || cutoff >= end ||
      !Number.isInteger(params.seed) || ![800].includes(params.targetStudentCount) || params.targetReservationCount !== 2500 ||
      params.slaClock !== 'elapsed') throw Error('Parametreler sabit hedeflere ve arşiv kesimine uymuyor')
  let state = params.seed >>> 0
  const rand = n => {
    if (!Number.isSafeInteger(n) || n <= 0) throw Error('Geçersiz rastgelelik aralığı')
    state = (Math.imul(state,1664525) + 1013904223) >>> 0
    return Math.floor(state / 4294967296 * n)
  }
  const pick = list => list[rand(list.length)]
  const batch = Object.fromEntries(['main','askida','generated'].map(k => [k,id('source_batches',k)]))
  const rows = table => tables[table] ??= []
  const add = (table,key,values,origin='generated',reference=null) => {
    const record = { id:id(table,key), ...values }
    rows(table).push(record)
    provenance[record.id] = { origin, reference }
    return record
  }
  const map = (batchKey,entity,sourceId,target,record) => {
    const reference = { batch:batchKey, entity, id:sourceId }
    return add('source_id_map',batchKey+':'+entity+':'+sourceId,{
      batch_id:batch[batchKey],source_entity:entity,source_id:sourceId,target_entity:target,target_id:record.id,
    },'derived',reference)
  }
  const archive = (batchKey, entity, raw, target, values, origin='original') => {
    const row = add(target,raw.id,values,origin,{ batch:batchKey,entity,id:raw.id })
    map(batchKey,entity,raw.id,target,row)
    return row
  }
  return { params,tables,provenance,cutoff,start,end,rand,pick,rows,add,map,archive,batch }
}

const first = ['Elif','Defne','İrem','Zeynep','Ece','Selin','Nehir','Duru','Aslı','Buse','Yağmur','Eylül',
  'Deniz','Sarp','Kerem','Yiğit','Onur','Eren','Bora','Kaan','Umut','Mert','Cem','Arda','Can','Tolga','Emir','Ozan']
const last = ['Aydın','Öztürk','Güneş','Demir','Şahin','Kaya','Yıldız','Arslan','Akın','Güven','Toprak','Ergin',
  'Korkmaz','Uçar','Özkan','Bozkurt','Yalçın','Çelik','Türker','Özer','Özdemir','Koç','Taş','Kılıç','Kurt','Işık','Erdem','Yaman']
export function fictionalName(ctx,index) {
  return first[(index + ctx.params.seed % first.length) % first.length] + ' ' +
    last[(Math.floor(index/first.length) + Math.floor(ctx.params.seed/first.length)) % last.length]
}
export function verification(ctx,subject,idValue,at,verified=true) {
  const table=subject+'_verification_events'
  return ctx.add(table,idValue+':verification',{
    [subject+'_id']:idValue,status:verified?'verified':'pending',occurred_at:verified?iso(at):null,recorded_at:iso(at),
  })
}
export function consent(ctx, studentId, channel, value, at, origin='generated', reference=null) {
  const key=studentId+':'+channel
  const row=ctx.add('communication_consents',key,{student_id:studentId,channel},origin,reference)
  return ctx.add('consent_events',key+':snapshot',{consent_id:row.id,status:value,occurred_at:iso(at)},origin,reference)
}

