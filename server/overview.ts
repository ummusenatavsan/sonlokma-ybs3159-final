import type { Metric, OverviewChart, OverviewPayload, PlotRow } from '../src/domain/overview.ts'
import { buckets, coverageStart, demoAnalysisAsOf, readOverviewRange, localDay, type Window } from './overviewDates.ts'
import type { Row, Staff, Tables } from './demoStaff.ts'

const time = (value: Row[string]) => typeof value === 'string' ? Date.parse(value) : NaN
const inRange = (date: number, range: Window) => date >= range.start && date < range.end
const before = (date: number, range: Window, inclusive: boolean) => inclusive ? date <= range.end : date < range.end
const sum = <T>(rows: T[], measure: (row: T) => number) => rows.reduce((total, row) => total + measure(row), 0)
function groupBy<T, K>(rows: T[], key: (row: T) => K) {
  const groups = new Map<K, T[]>()
  for (const row of rows) {
    const value = key(row)
    const bucket = groups.get(value)
    if (bucket) bucket.push(row)
    else groups.set(value, [row])
  }
  return groups
}
const group = (rows: Row[], key: string) => groupBy(rows, row => row[key])
const count = (labels: string[]) => [...groupBy(labels, name => name)].map(([label, rows]) =>
  ({ label, values: [rows.length], key: label })).sort((a, b) => b.values[0] - a.values[0] || a.label.localeCompare(b.label, 'tr'))
const titles: Record<string, string> = {
  delivered: 'Teslim', canceled: 'İptal', no_show: 'Gelmedi', reserved: 'Ayrılmış', unknown: 'Sonuç zamanı belirsiz',
  urgent: 'Acil', normal: 'Normal', high: 'Yüksek', '': 'Belirtilmemiş',
}
const labels: Record<string, string> = {
  K01: 'Toplam standart işlem hacmi', K02: 'Platform komisyon geliri', K03: 'Aktif öğrenci',
  K04: 'İlk gözlenen yeni öğrenci', K05: 'Kurtarılan fiziksel paket', K06: 'Ortalama ücretli sipariş tutarı',
  K07: 'Tekrar satın alma oranı', K08: 'Açık destek talebi', K35: 'İşlemdeki talep',
  K36: 'Acil açık talep', K37: 'İlk yanıt bekleyen', K38: 'İlk yanıt SLA ihlali',
}
const units: Record<string, Metric['unit']> = { K01: 'money', K02: 'money', K06: 'money', K07: 'percent' }

export function createOverview(t: Tables,sourceAsOf=demoAnalysisAsOf,source:'demo'|'synthetic'|'connected'='demo',replyEvidence=true) {
  const event = group(t.reservation_status_events, 'reservation_id')
  const items = group(t.reservation_items, 'reservation_id')
  const packs = new Map(t.packages.map(pack => [pack.id, pack]))
  const categoryNames = new Set(t.packages.map(pack => pack.category))
  const reservations = t.reservations.map(row => {
    const lines = items.get(row.id) ?? []
    const events = [...(event.get(row.id) ?? [])].sort((a, b) => time(a.occurred_at) - time(b.occurred_at))
    const delivered = time(events.find(entry => entry.status === 'delivered')?.occurred_at)
    const gross = row.kind === 'standard' && Number.isFinite(delivered)
      ? sum(lines.filter(line => line.kind === 'standard' && Number(line.unit_price_kurus) > 0),
        line => Number(line.delivered_quantity) * Number(line.unit_price_kurus)) : 0
    return { row, lines, events, delivered, gross, fee: Math.floor((gross * 15 + 50) / 100), booked: time(row.booked_at) }
  })
  const paid = reservations.filter(row => row.gross > 0)
  const first = new Map<Row[string], number>()
  for (const entry of paid) first.set(entry.row.student_id, Math.min(first.get(entry.row.student_id) ?? Infinity, entry.delivered))
  const supportEvents = group(t.support_status_events, 'ticket_id')
  const messages = group(t.support_first_replies??t.support_messages.filter(row => row.actor_kind === 'staff' && row.is_public === true), 'ticket_id')
  const assignments = group(t.support_assignments, 'staff_id')
  const commitments = new Map(t.support_sla_commitments.map(row => [row.ticket_id, row]))
  const payments = t.contribution_payment_records.filter(row => ['paid', 'simulated_paid'].includes(String(row.status)))
  const unitsByContribution = group(t.suspended_package_units, 'contribution_id')
  const publication = group(t.suspended_package_events.filter(row => row.event_kind === 'published'), 'contribution_id')
  const allocations = group(t.suspended_package_allocations, 'unit_id')

  function paidMetrics(range: Window) {
    const sales = paid.filter(row => inRange(row.delivered, range))
    const students = groupBy(sales, row => row.row.student_id)
    const gross = sum(sales, row => row.gross)
    const newStudents = [...students.keys()].filter(id => inRange(first.get(id)!, range)).length
    const repeat = [...students.values()].filter(rows => rows.length >= 2).length
    return { gross, fee: sum(sales, row => row.fee), sales: sales.length, active: students.size, newStudents, repeat }
  }

  function ticketScope(range: Window, staff?: Staff) {
    const current = range.end === Date.parse(sourceAsOf)
    const eventEnd = current ? Infinity : range.end
    const assigned = staff && new Set((assignments.get(staff.id) ?? []).filter(row => row.demo ? current && !row.ended_at :
      time(row.assigned_at) < range.end && !row.unassigned_at && !t.support_assignments.some(next=>next.demo&&next.ticket_id===row.ticket_id) &&
      (!row.ended_at || time(row.ended_at) >= range.end)).map(row => row.ticket_id))
    return t.support_tickets.filter(row => time(row.opened_at) < range.end && (!assigned || assigned.has(row.id)))
      .map(row => {
        const status = [...(supportEvents.get(row.id) ?? [])].filter(entry => time(entry.occurred_at) < eventEnd)
          .sort((a, b) => time(b.occurred_at) - time(a.occurred_at))[0]?.status
        const response = Math.min(...(messages.get(row.id) ?? []).map(entry => time(entry.occurred_at))
          .filter(at => at < eventEnd))
        const target = commitments.get(row.id)
        const hours = row.priority === 'urgent' ? 2 : row.priority === 'normal' ? 24 : null
        const due = target && hours !== null ? time(row.opened_at) + hours * 3_600_000 : NaN
        return { row, status, response, due }
      })
  }

  function results(scope: typeof reservations, range: Window) {
    const complete = range.end >= Date.parse(sourceAsOf)
    const data = scope.map(entry => {
      if (complete) return String(entry.row.current_status)
      if (entry.events.some(e => e.status === 'no_show' && !Number.isFinite(time(e.occurred_at)))) return 'unknown'
      return String(entry.events.filter(e => time(e.occurred_at) < range.end).at(-1)?.status ?? 'unknown')
    })
    return ['delivered','canceled','no_show','reserved','unknown'].map(key =>
      ({ key, label: titles[key], values: [data.filter(value => value === key).length] }))
      .filter(row => row.key !== 'unknown' || row.values[0] > 0)
  }

  function contribution(range: Window) {
    const cohort = payments.filter(row => inRange(time(row.occurred_at), range))
    const contributionIds = new Set(cohort.map(row => row.contribution_id))
    const physical = [...contributionIds].flatMap(id => unitsByContribution.get(id) ?? [])
    const published = physical.filter(unit => publication.get(unit.contribution_id)?.some(row => time(row.occurred_at) < range.end))
    const allocated = physical.filter(unit => allocations.get(unit.id)?.some(row => time(row.allocated_at) < range.end))
    const delivered = allocated.filter(unit => allocations.get(unit.id)?.some(row =>
      row.outcome === 'delivered' && time(row.ended_at) < range.end))
    return { payments: sum(cohort, row => Number(row.amount_kurus)), contributionCount: contributionIds.size,
      physical: physical.length, published: published.length, allocated: allocated.length, delivered: delivered.length }
  }

  return function overview(staff: Staff, params: URLSearchParams, asOf = sourceAsOf): OverviewPayload | null {
    const period = readOverviewRange(params, asOf)
    const category = params.get('category')
    const scale = params.get('scale') ?? 'month'
    if (!period || (category !== null && (!categoryNames.has(category) || staff.role === 'SUPPORT')) ||
      (scale !== 'month' && scale !== 'week' && scale !== 'day')) return null
    const { range, compare } = period
    const current = paidMetrics(range)
    const prior = compare && paidMetrics(compare)
    const endTime = time(asOf)
    const chartRows = buckets(range, scale === 'day' && range.end - range.start > 32 * 86_400_000 ? 'week' : scale)
    const metrics: Metric[] = []
    const charts: OverviewChart[] = []
    function add(id: string, value: number | null, previous: number | null, note?: string, detail?: PlotRow[]) {
      metrics.push({ id, label: labels[id], unit: units[id] ?? 'number', value, previous, note, detail })
    }
    function chart(id: OverviewChart['id'], series: string[], rows: PlotRow[], state: OverviewChart['state'],
      note?: string, detail?: PlotRow[], partial?: boolean) {
      charts.push({ id, series, rows, state, note, detail, partial })
    }
    const rowFor = (bucket: Window, values: PlotRow['values']): PlotRow => ({
      label: scale === 'month' ? new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'Europe/Istanbul' }).format(bucket.start) :
        bucket.from.slice(8) + '.' + bucket.from.slice(5, 7),
      key: bucket.from, from: bucket.from, to: bucket.to, values,
    })
    const snapshot = (window: Window, scoped?: Staff) => ticketScope(window, scoped)
      .filter(item => item.status === 'open' || item.status === 'in_progress')
    const physical = (window: Window) => reservations.filter(row => inRange(row.delivered, window))
    const physicalTotal = (rows: typeof reservations) => sum(rows, row => sum(row.lines, line => Number(line.delivered_quantity)))
    const categoryRows = (cohort: typeof reservations, byPackage: boolean) => {
      const groups = new Map<string, Set<Row[string]>>()
      for (const entry of cohort) for (const line of entry.lines) {
        const pack = packs.get(line.package_id)
        if (!pack || (byPackage && pack.category !== category)) continue
        const key = String(byPackage ? pack.name : pack.category)
        if (!groups.has(key)) groups.set(key, new Set())
        groups.get(key)!.add(entry.row.id)
      }
      return [...groups].map(([label, set]) => ({ label, key: label, values: [set.size] })).sort((a,b) => b.values[0] - a.values[0])
    }
    const cohort = reservations.filter(row => inRange(row.booked, range))
    const filtered = category ? cohort.filter(entry => entry.lines.some(line => packs.get(line.package_id)?.category === category)) : cohort
    const reservedNote = range.partial ? (source==='connected'?'Dönem veritabanı kesimine kadar.':'24 Aralık kesimi 12.00 İstanbul.') : undefined

    if (staff.role === 'ADMIN') {
      add('K01', current.gross, prior?.gross ?? null)
      add('K02', current.fee, prior?.fee ?? null, 'İşlem başına %15.',
        [{ label: 'Hesaplanan işletme payı', values: [current.gross - current.fee] }])
    }
    if (staff.role !== 'SUPPORT') {
      add('K03', current.active, prior?.active ?? null)
      add('K04', current.newStudents, prior?.newStudents ?? null)
      add('K07', current.active ? current.repeat / current.active * 100 : null,
        prior?.active ? prior.repeat / prior.active * 100 : null, current.active ? undefined : 'Ücretli teslim alan öğrenci yok.')
    }
    if (staff.role === 'ADMIN') {
      const delivered = physical(range)
      add('K05', physicalTotal(delivered), compare ? physicalTotal(physical(compare)) : null, reservedNote,
        ['standard','suspended'].map(key => ({ label: key === 'standard' ? 'Standart paket' : 'Askıda paket',
          values: [physicalTotal(delivered.filter(row => row.row.kind === key))] })))
      add('K06', current.sales ? current.gross / current.sales : null,
        prior?.sales ? prior.gross / prior.sales : null, current.sales ? undefined : 'Ücretli sipariş yok.')
      add('K08', snapshot(range).length, compare ? snapshot(compare).length : null)
      const financialSeries = ['Standart hacim', '%15 komisyon']
      if (compare) financialSeries.push('Önceki hacim')
      chart('G01', financialSeries, chartRows.map(bucket => {
        const stats = paidMetrics(bucket)
        const row = rowFor(bucket, [stats.gross, stats.fee])
        if (!compare) return row
        const shift = range.start - compare.start
        const start = bucket.start - shift
        const end = bucket.end - shift
        const previousFrom = localDay(start)
        const previousTo = localDay(end - 1)
        const previous = paidMetrics({ start, end, from: previousFrom, to: previousTo, partial: bucket.partial })
        return { ...row, previousFrom, previousTo, values: [...row.values, previous.gross] }
      }), current.sales || prior?.sales ? 'ready' : 'empty',
      'Komisyon her ücretli standart teslimatın %15’idir.')
    }
    if (staff.role !== 'SUPPORT') {
      chart('G02', ['İlk gözlenen', 'Geri dönen'], chartRows.map(bucket => {
        const stats = paidMetrics(bucket)
        return rowFor(bucket, [stats.newStudents, stats.active - stats.newStudents])
      }), current.sales ? 'ready' : 'empty',
      'İlk gözlenen ücretli teslim esas alınır. Kategori seçimi bu öğrenci kapsamını değiştirmez.')
      chart('G03', ['Benzersiz rezervasyon'], categoryRows(cohort, false), cohort.length ? 'ready' : 'empty',
        reservedNote, category ? categoryRows(filtered, true) : undefined)
    }
    if (staff.role === 'ADMIN') {
      chart('G04', ['Rezervasyon'], results(filtered, range), filtered.length ? 'ready' : 'empty',
        category ? category + ' · ' + (reservedNote ?? 'Kategori kapsamı') : reservedNote,
        ['standard','suspended'].flatMap(key => results(filtered.filter(row => row.row.kind === key), range)
          .map(row => ({ ...row, label: (key === 'standard' ? 'Standart · ' : 'Askıda · ') + row.label }))),
        range.end < endTime && filtered.some(entry => entry.events.some(e => e.status === 'no_show' && !Number.isFinite(time(e.occurred_at)))))
      const impact = contribution(range)
      chart('G05', ['Tekil fiziksel birim'], [
        { label: 'Finanse edildi', values: [impact.physical] }, { label: 'Yayımlandı', values: [impact.published] },
        { label: 'Tahsis edildi', values: [impact.allocated] }, { label: 'Teslim edildi', values: [impact.delivered] },
      ], impact.physical ? 'ready' : 'empty',
      impact.contributionCount + (source==='connected'?' ödemesi doğrulanmış katkı · ':' simüle katkı · ') + new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(impact.payments / 100),
      undefined, range.end < endTime)
    }
    if (staff.role === 'SUPPORT') {
      function queueMetrics(window: Window) {
        const scoped = ticketScope(window, staff)
        const active = scoped.filter(item => item.status === 'open' || item.status === 'in_progress')
        const targets = scoped.filter(item => Number.isFinite(item.due) && inRange(item.due, window))
        return { active, scoped, values: {
          K08: active.length, K35: active.filter(item => item.status === 'in_progress').length,
          K36: active.filter(item => item.row.priority === 'urgent').length,
          K37: !replyEvidence||active.some(item => !commitments.has(item.row.id)) ? null :
            active.filter(item => !Number.isFinite(item.response)).length,
          K38: replyEvidence&&targets.length ? targets.filter(item => before(item.due, window, false) && item.response > item.due).length : null,
        }, targets }
      }
      const queue = queueMetrics(range)
      const previous = compare && queueMetrics(compare)
      for (const [id, value] of Object.entries(queue.values)) {
        add(id, value, previous?.values[id as keyof typeof queue.values] ?? null,
          id === 'K37' && value === null ? 'Bazı açık dosyalarda ilk yanıt kanıtı eksik.' :
            id === 'K38' ? (value === null ? 'Dönemde gözlenen ilk yanıt hedefi yok.' : 'Acil 2 saat · Normal 24 saat') : 'Yetkili kuyruğun dönem sonu durumu.',
          id === 'K38' && value !== null ? [
            { label: 'Vadesi geçmiş yanıtsız', values: [queue.targets.filter(item => !Number.isFinite(item.response)).length] },
            { label: 'Geç yanıt', values: [queue.targets.filter(item => Number.isFinite(item.response) && item.response > item.due).length] },
          ] : undefined)
      }
      const categoryDetails = count(queue.active.map(item => String(item.row.category ?? 'Belirtilmemiş')))
      chart('G19', ['Açık talep'], count(queue.active.map(item => titles[String(item.row.priority ?? '')] ?? 'Belirtilmemiş')),
        queue.active.length ? 'ready' : 'empty', 'Kendi yetkili kuyruğun · dönem sonu', categoryDetails)
      const ids = new Set(queue.scoped.map(item => item.row.reservation_id).filter(Boolean))
      const related = cohort.filter(entry => ids.has(entry.row.id))
      chart('G20', ['İlişkili rezervasyon'], results(related, range), related.length ? 'ready' : 'empty',
        'Yalnız yetkili dosyalarla ilişkili benzersiz rezervasyonlar.')
    }

    const order = ['K01','K02','K03','K04','K05','K06','K07','K08','K35','K36','K37','K38']
    return { analysisAsOf: asOf, coverageStart, range, comparison: compare,
      scope: staff.role === 'SUPPORT' ? 'Yetkili kişisel kuyruk' : staff.role === 'MARKETING' ? 'Edinim ve paket talebi' : 'Finans ve operasyon',
      category, metrics: metrics.sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id)), charts }
  }
}
