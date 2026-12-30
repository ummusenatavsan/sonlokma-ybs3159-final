import type { createStudentChanges } from './studentChanges.ts'
import { badgeFor, badges, lifeFor, lifeLabels, verificationLabels, type Badge, type Life, type StudentGroup,
  type StudentList, type StudentMetric, type StudentOverview, type StudentProfile, type StudentRow, type Verification } from '../src/domain/students.ts'
import { demoAnalysisAsOf, localDay, readOverviewRange, type Window } from './overviewDates.ts'
import { createRfm } from './rfm.ts'
import type { Row, Staff, Tables } from './demoStaff.ts'

const time = (value: Row[string]) => typeof value === 'string' ? Date.parse(value) : NaN
const number = (value: Row[string]) => typeof value === 'number' ? value : 0
const str = (value: Row[string]) => typeof value === 'string' ? value : ''
const nullable = (value: Row[string]) => str(value) || null
const collator = new Intl.Collator('tr')

const dayMs = 86_400_000
const dayDistance = (from: number, through: number) => (Date.parse(localDay(through)) - Date.parse(localDay(from))) / dayMs
const fold = (value: string) => value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i')
function index(rows: Row[], key: string) {
  const result = new Map<Row[string], Row[]>()
  for (const row of rows) {
    const list = result.get(row[key])
    if (list) list.push(row)
    else result.set(row[key], [row])
  }
  return result
}
function lastBefore(rows: Row[], limit: number, date = 'occurred_at', observed?: string) {
  return rows.reduce<Row | undefined>((latest, event) => {
    const at = time(event[date] ?? (observed ? event[observed] : undefined))
    const prior = latest ? time(latest[date] ?? (observed ? latest[observed] : undefined)) : -Infinity
    return at < limit && at >= prior ? event : latest
  }, undefined)
}
const stateLabels: Record<string, string> = {
  delivered: 'Teslim edildi', canceled: 'İptal edildi', no_show: 'Teslim alınmadı', reserved: 'Ayrılmış',
  open: 'Açık', in_progress: 'İşlemde', resolved: 'Çözüldü', closed: 'Kapalı',
}
function state(row: Row, history: Row[], cut: number, demoEnd:number) {
  if (cut === demoEnd) return stateLabels[str(row.current_status)] ?? 'Bilinmiyor'
  if (history.some(event => event.status === 'no_show' && !event.occurred_at)) return 'Olay tarihi bilinmiyor'
  return stateLabels[str(lastBefore(history, cut)?.status)] ?? 'Bilinmiyor'
}

export function createStudents(t: Tables, changes?: ReturnType<typeof createStudentChanges>,asOf=demoAnalysisAsOf,rfm=createRfm(t)) {
  const demoEnd=time(asOf)
  const studentCodes = new Map(t.source_id_map.filter(row => row.source_entity === 'demoCrm.students')
    .map(row => [row.target_id, str(row.source_id)]))
  const reservationEvents = index(t.reservation_status_events, 'reservation_id')
  const reservationsByStudent = index(t.reservations, 'student_id')
  const items = index(t.reservation_items, 'reservation_id')
  const packs = new Map(t.packages.map(row => [row.id, row]))
  const verificationEvents = index(t.student_verification_events, 'student_id')
  const consents = index(t.communication_consents, 'student_id')
  const consentEvents = index(t.consent_events, 'consent_id')
  const supportEvents = index(t.support_status_events, 'ticket_id')
  const ticketsByStudent = index(t.support_tickets, 'student_id')
  const assignments = index(t.support_assignments, 'staff_id')
  const activity = index(t.student_activity_events, 'student_id')
  const categories = [...new Set(t.packages.map(row => str(row.category)))].sort(collator.compare)
  const deliveries = new Map(t.reservations.map(row => {
    const events = reservationEvents.get(row.id) ?? []
    const at = time(events.find(event => event.status === 'delivered')?.occurred_at)
    const lines = items.get(row.id) ?? []
    const physical = lines.reduce((sum, line) => sum + number(line.delivered_quantity), 0)
    const paid = row.kind === 'standard' ? lines.filter(line => number(line.unit_price_kurus) > 0 && number(line.delivered_quantity) > 0) : []
    const gross = paid.reduce((sum, line) => sum + number(line.delivered_quantity) * number(line.unit_price_kurus), 0)
    return [row.id, { row, at, physical, gross, paid }]
  }))

  function authorizedCases(staff: Staff, end: number) {
    const current = (assignments.get(staff.id) ?? []).filter(row => row.demo ? end === demoEnd && !row.ended_at :
      time(row.assigned_at) <= end && !row.unassigned_at && !t.support_assignments.some(next=>next.demo&&next.ticket_id===row.ticket_id) &&
      time(row.assigned_at) <= demoEnd && (!row.ended_at || time(row.ended_at) > demoEnd))
    return new Set(current.map(row => row.ticket_id))
  }
  function permissionRows(id: string, end: number) {
    return (consents.get(id) ?? []).map(row => {
      const event = lastBefore(consentEvents.get(row.id) ?? [], end)
      return { channel: str(row.channel), state: str(event?.status) || 'unknown', date: nullable(event?.occurred_at) }
    })
  }
  function student(row: Row, window: Window) {
    const id = str(row.id)
    const source = (reservationsByStudent.get(id) ?? []).flatMap(booking => {
      const delivery = deliveries.get(booking.id)
      return delivery && delivery.at < window.end && delivery.physical > 0 ? [delivery] : []
    }).sort((a, b) => a.at - b.at)
    const paid = source.filter(entry => entry.gross > 0)
    const periodPaid = paid.filter(entry => entry.at >= window.start)
    const last = paid.at(-1)?.at
    const physical = source.reduce((sum, entry) => sum + entry.physical, 0)
    const verification = lastBefore(verificationEvents.get(id) ?? [], window.end, 'occurred_at', 'recorded_at')
    const status=String(verification?.status)
    const verificationCode:Verification=Object.hasOwn(verificationLabels,status)?status as Verification:'unknown'
    const life = lifeFor(last === undefined ? null : dayDistance(last, window.end - 1))
    const change = window.end === demoEnd ? changes?.get(id) : undefined
    const display = change ? { ...row, display_name: change.name, account_status: change.status } : row
    return { id, row: display, change, source, paid, periodPaid, last, physical, verification, verificationCode, life, badge: badgeFor(physical).id }
  }
  function universe(staff: Staff, window: Window) {
    const allowed = staff.role === 'SUPPORT' ? authorizedCases(staff, window.end) : null
    const ids = allowed && new Set(t.support_tickets.filter(ticket => allowed.has(ticket.id) && time(ticket.opened_at) < window.end)
      .map(ticket => ticket.student_id))
    return t.students.filter(row => time(row.created_at) < window.end &&
      (!ids || ids.has(row.id)) &&
      (staff.role !== 'MARKETING' || permissionRows(str(row.id), window.end).some(permission => permission.state === 'granted')))
      .map(row => student(row, window))
  }
  type Computed = ReturnType<typeof student>
  function groups(data: Computed[], kind: 'badge' | 'life'): StudentGroup[] {
    const choices = kind === 'badge' ? badges.map(badge => [badge.id, badge.label] as const) : Object.entries(lifeLabels)
    return choices.map(([key, name]) => ({ key, name, count: data.filter(row => row[kind] === key).length }))
  }
  function purchases(rows: Computed[], category: string) {
    return rows.reduce((total, row) => total + row.periodPaid.reduce((count, delivery) => count +
      delivery.paid.filter(line => packs.get(line.package_id)?.category === category)
        .reduce((qty, line) => qty + number(line.delivered_quantity), 0), 0), 0)
  }
  function optional(value: string | null, allowed: readonly string[]) {
    return value === null || allowed.includes(value)
  }
  function validFilters(params: URLSearchParams) {
    return optional(params.get('badge'), badges.map(badge => badge.id)) &&
      optional(params.get('life'), Object.keys(lifeLabels)) &&
      optional(params.get('category'), categories) &&
      optional(params.get('verification'), Object.keys(verificationLabels))
  }
  function subject(rows: Computed[], params: URLSearchParams) {
    const badge = params.get('badge'), life = params.get('life'), category = params.get('category'), verification = params.get('verification')
    return rows.filter(row => (!badge || row.badge === badge) && (!life || row.life === life) &&
      (!verification || row.verificationCode === verification) && (!category || purchases([row], category) > 0))
  }
  function window(params: URLSearchParams) {
    return readOverviewRange(params,asOf)?.range
  }
  function baseRow(row: Computed, support: boolean): StudentRow {
    return { id: row.id, code: studentCodes.get(row.id), name: str(row.row.display_name), badge: row.badge, verification: row.verificationCode,
      ...(row.row.origin==='website_prototype'?{origin:'website_prototype' as const}:{}),
      ...(support ? {} : { life: row.life, paidCount: row.paid.length, physical: row.physical,
        lastPaid: row.last === undefined ? null : localDay(row.last) }) }
  }

  function overview(staff: Staff, params: URLSearchParams): StudentOverview | null {
    const range = window(params)
    if (!range || !validFilters(params) || (staff.role === 'SUPPORT' && (params.has('life') || params.has('category')))) return null
    const available = universe(staff, range)
    const rows = subject(available, params)
    const active = rows.filter(row => row.periodPaid.length)
    const repeats = active.filter(row => row.periodPaid.length > 1).length
    const metrics: StudentMetric[] = [{ key: 'K39', label: staff.role === 'SUPPORT' ? 'Kuyruktaki öğrenci' : 'Toplam öğrenci', value: rows.length }]
    if (staff.role === 'SUPPORT') {
      metrics.push({ key: 'K43', label: 'Doğrulanmış öğrenci', value: rows.filter(row => row.verificationCode === 'verified').length })
    } else {
      metrics.push(
        { key: 'K03', label: 'Ücretli aktif öğrenci', value: active.length, period: true },
        { key: 'K29', label: 'Pasif müşteri', value: rows.filter(row => row.life === 'passive').length },
        { key: 'K07', label: 'Tekrar satın alma', value: active.length ? repeats / active.length * 100 : null, percent: true, period: true },
        { key: 'K40', label: 'Henüz ücretli teslimi yok', value: rows.filter(row => row.life === 'never').length },
        { key: 'K41', label: 'Askıda ön koşullarını karşılayan', value: rows.filter(row => row.physical >= 8 && row.verificationCode === 'verified').length },
      )
    }
    if (staff.role === 'ADMIN') metrics.splice(5, 0,
      { key: 'K42', label: 'Rozet eşiğini karşılayan', value: rows.filter(row => row.physical >= 8).length })
    // Self-exclusion keeps the selected chart's context available while the other views cross-filter.
    const without = (keys: string[]) => {
      const filters = new URLSearchParams(params)
      keys.forEach(key => filters.delete(key))
      return subject(available, filters)
    }
    const badgeUniverse = without(['badge'])
    const lifeUniverse = without(['life'])
    const matrixUniverse = without(['life', 'category'])
    return {
      start: range.from, end: range.to, partial: range.partial, total: rows.length,
      scope: staff.role === 'SUPPORT' ? 'Yetkili destek kuyruğundaki öğrenciler' :
        staff.role === 'MARKETING' ? 'İletişim izni gözlenen segmentler' : 'Öğrenci davranışı ve yaşam döngüsü',
      metrics, badges: groups(badgeUniverse, 'badge'),
      lifecycle: staff.role === 'SUPPORT' ? [] : groups(lifeUniverse, 'life'),
      matrix: { categories: staff.role === 'SUPPORT' ? [] : categories,
        rows: staff.role === 'SUPPORT' ? [] : Object.entries(lifeLabels).map(([key, name]) => ({
          key: key as Life, name, counts: categories.map(category => purchases(matrixUniverse.filter(row => row.life === key), category)),
        })) },
    }
  }

  function list(staff: Staff, params: URLSearchParams): StudentList | null {
    if (staff.role === 'MARKETING') return null
    const range = window(params)
    const search = (params.get('q') ?? '').trim()
    const page = Number(params.get('page') ?? '1')
    const sort = params.get('sort') ?? 'name'
    const after = params.get('after')
    if (!range || !validFilters(params) || search.length > 100 || !Number.isSafeInteger(page) || page < 1 ||
      !['name', 'latest', 'physical'].includes(sort) ||
      (after !== null && (!/^2026-\d\d-\d\d$/.test(after) || !Number.isFinite(time(after)) || localDay(time(after)) !== after)) ||
      (staff.role === 'SUPPORT' && (params.has('life') || params.has('category') || after || sort !== 'name'))) return null
    const needle = fold(search)
    const rows = subject(universe(staff, range), params)
      .filter(row => (!needle || fold(str(row.row.display_name)).includes(needle) || row.id.includes(needle) || fold(studentCodes.get(row.id) ?? '').includes(needle)) &&
        (!after || (row.last !== undefined && localDay(row.last) >= after)))
      .sort((a, b) => (sort === 'latest' ? (b.last ?? 0) - (a.last ?? 0) : sort === 'physical' ? b.physical - a.physical : 0) ||
        collator.compare(str(a.row.display_name), str(b.row.display_name)) || a.id.localeCompare(b.id))
    const pageSize = 12
    const actualPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)))
    return { total: rows.length, page: actualPage, pageSize,
      rows: rows.slice((actualPage - 1) * pageSize, actualPage * pageSize).map(row => baseRow(row, staff.role === 'SUPPORT')) }
  }

  function profile(staff: Staff, id: string, params: URLSearchParams): StudentProfile | null {
    const range = window(params)
    if (!range || staff.role === 'MARKETING') return null
    const source = t.students.find(row => row.id === id && time(row.created_at) < range.end)
    if (!source) return null
    const allowed = staff.role === 'SUPPORT' ? authorizedCases(staff, range.end) : null
    const tickets = (ticketsByStudent.get(id) ?? []).filter(row =>
      time(row.opened_at) < range.end && (!allowed || allowed.has(row.id)))
    if (allowed && !tickets.length) return null
    const scopedBookings = allowed && new Set(tickets.map(row => row.reservation_id))
    const row = student(source, range)
    const reservations = (reservationsByStudent.get(id) ?? []).filter(row => time(row.booked_at) < range.end &&
      (!scopedBookings || scopedBookings.has(row.id))).sort((a,b) => time(b.booked_at) - time(a.booked_at))
    const output: StudentProfile = { ...baseRow(row, Boolean(allowed)), createdAt: str(source.created_at),
      account: str(row.row.account_status), verifiedAt: row.verificationCode === 'verified' ? nullable(row.verification?.occurred_at) : null,
      verifiedObservedAt: row.verificationCode === 'verified' && !row.verification?.occurred_at ? nullable(row.verification?.recorded_at) : null,
      reservations: reservations.map(booking => ({ id: str(booking.id), date: str(booking.booked_at),
        status: state(booking, reservationEvents.get(booking.id) ?? [], range.end,demoEnd), type: str(booking.kind),
        packages: [...new Set((items.get(booking.id) ?? []).map(line => str(packs.get(line.package_id)?.name)).filter(Boolean))] })),
      support: tickets.map(ticket => ({ id: str(ticket.id), date: str(ticket.opened_at), label: str(ticket.category),
        status: state(ticket, supportEvents.get(ticket.id) ?? [], range.end,demoEnd) })),
    }
    if (allowed) return output
    if (range.end === demoEnd) output.editVersion = row.change?.version ?? 0
    const gross = row.paid.reduce((total, delivery) => total + delivery.gross, 0)
    const next = badges.find(badge => badge.threshold > row.physical)
    const badgeHistory: NonNullable<StudentProfile['privateAnalytics']>['badgeHistory'] = [
      { badge: badges[0].id, value: 0, date: str(source.created_at) },
    ]
    let running = 0, current: Badge = badges[0].id
    for (const delivery of row.source) {
      running += delivery.physical
      const badge = badgeFor(running).id
      if (badge !== current) { badgeHistory.push({ badge, value: running, date: new Date(delivery.at).toISOString() }); current = badge }
    }
    output.privateAnalytics = {
      rfm:rfm.score(id,range.start,range.end),
      gross, average: row.paid.length ? gross / row.paid.length : null,
      suspended: row.source.filter(entry => entry.row.kind === 'suspended').reduce((total, entry) => total + entry.physical, 0),
      nextBadge: next?.id ?? null, rateProgress: next ? next.threshold - row.physical : null,
      preferences: categories.map(category => ({ key: category, name: category, count: purchases([{ ...row, periodPaid: row.paid }], category) })),
      badgeHistory, consents: permissionRows(id, range.end),
      activity: (activity.get(id) ?? []).filter(event => time(event.occurred_at) < range.end)
        .sort((a,b) => time(b.occurred_at) - time(a.occurred_at))
        .slice(0, 10).map(event => ({ kind: str(event.event_type), date: str(event.occurred_at) })),
    }
    return output
  }

  function exportSummary(staff: Staff, params: URLSearchParams) {
    if (staff.role === 'SUPPORT') return null
    const range = window(params)
    if (!range || !validFilters(params)) return null
    const filtered = subject(universe(staff, range), params)
    const rows = [['Kırılım', 'Grup', 'Adet'], ...groups(filtered, 'badge').map(row => ['Rozet', row.name, row.count]),
      ...groups(filtered, 'life').map(row => ['Yaşam döngüsü', row.name, row.count])]
    return '\ufeff' + rows.map(row => row.join(';')).join('\r\n')
  }

  return { overview, list, profile, exportSummary }
}
