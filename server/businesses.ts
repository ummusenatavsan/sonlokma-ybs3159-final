import { businessBadges, resultNames, type BusinessBadge, type BusinessList, type BusinessOverview,
  type BusinessPoint, type BusinessProfile, type Outcomes, type Result, type TrustMove } from '../src/domain/businesses.ts'
import { demoAnalysisAsOf, readOverviewRange, type Window } from './overviewDates.ts'
import type { createBusinessChanges } from './businessChanges.ts'
import type { Row, Staff, Tables } from './demoStaff.ts'

const str = (value: Row[string]) => typeof value === 'string' ? value : ''
const num = (value: Row[string]) => typeof value === 'number' ? value : 0
const nullableNum = (value: Row[string]) => typeof value === 'number' ? value : null
const at = (value: Row[string]) => Date.parse(str(value))

const tr = new Intl.Collator('tr')
const between = (value: number, range: Window) => value >= range.start && value < range.end
const rate = (value: number, total: number) => total ? value * 100 / total : null
const clamp = (score: number) => Math.max(0, Math.min(100, score))
const outcomes = (): Outcomes => ({ delivered: 0, canceled: 0, no_show: 0, reserved: 0, unknown: 0 })
const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0)
const keyed = (rows: Row[]) => new Map(rows.map(row => [row.id, row]))
function group(rows: Row[], key: string) {
  const result = new Map<Row[string], Row[]>()
  for (const row of rows) {
    const current = result.get(row[key])
    if (current) current.push(row)
    else result.set(row[key], [row])
  }
  return result
}

export const complaintRules = {
  missing_item: { label: 'Eksik ürün', drop: -3, coupon: 30 },
  late_pickup: { label: 'Geç teslim', drop: -2, coupon: 20 },
  package_canceled: { label: 'İşletme kaynaklı iptal', drop: -5, coupon: 50 },
  freshness: { label: 'Tazelik ve kalite', drop: -4, coupon: 40 },
} as const
const ruleFor = (category: Row[string]) => Object.hasOwn(complaintRules, str(category)) ? complaintRules[str(category) as keyof typeof complaintRules] : undefined
export function badgeAt(score: number, rating: number | null): BusinessBadge {
  return score >= 97 && rating !== null && rating >= 4.7 ? 'sifir-atik-elcisi' : score >= 94 ? 'guvenilir-esnaf' : 'ogrenci-dostu'
}
function verifiedAt(review: Row, cutoff: number) {
  return (review.status === 'verified' || review.status === 'reversed') &&
    Boolean(review.reviewer_staff_id && review.rule_version_id && review.incident_key && ruleFor(review.category)) &&
    at(review.reviewed_at) < cutoff && (!review.reversed_at || at(review.reversed_at) >= cutoff)
}

export function trustAt(business: Row, events: Row[], reviews: Map<Row[string], Row>, coupons: Map<Row[string], Row>, end: number) {
  const baseline = clamp(num(business.trust_baseline))
  const official = nullableNum(business.rating_catalog)
  let score = baseline
  const moves: TrustMove[] = []
  let badge = badgeAt(score, official)
  const badgeHistory: { date: string | null; badge: BusinessBadge }[] = [{ date: null, badge }]
  const applied = new Map<string, { review: Row; drop: number }>()
  const reversed = new Set<string>()
  for (const event of [...events].sort((a,b) => at(a.occurred_at) - at(b.occurred_at))) {
    if (!(at(event.occurred_at) < end) || event.business_id !== business.id) continue
    const review = reviews.get(event.complaint_review_id)
    if (!review || review.business_id !== business.id) continue
    const policy = ruleFor(review.category)
    if (!policy) continue
    const key = str(review.incident_key)
    const occurred = at(event.occurred_at)
    const before = score
    if (event.event_kind === 'deduction' && !applied.has(key) && event.delta === policy.drop &&
      verifiedAt(review, occurred + 1)) {
      score = clamp(score + policy.drop)
      applied.set(key, { review, drop: before - score })
    } else if (event.event_kind === 'reversal' && !reversed.has(key) &&
      applied.get(key)?.review.id === review.id && review.status === 'reversed' &&
      at(review.reversed_at) <= occurred && event.delta === -policy.drop) {
      score = clamp(score + applied.get(key)!.drop)
      reversed.add(key)
    } else continue
    const coupon = coupons.get(review.id)
    moves.push({ date: str(event.occurred_at), category: policy.label, before, after: score, delta: score - before,
      compensation: coupon && at(coupon.approved_at) < end && coupon.percent === policy.coupon &&
        (coupon.status === 'approved' || coupon.status === 'redeemed') ? policy.coupon : null })
    const next = badgeAt(score, official)
    if (badge !== next) { badge = next; badgeHistory.push({ date: str(event.occurred_at), badge }) }
  }
  return { baseline, current: score, badge, moves, badgeHistory }
}

export function createBusinesses(t: Tables, changes?: ReturnType<typeof createBusinessChanges>,asOf=demoAnalysisAsOf) {
  const demoEnd=at(asOf)
  const codes = new Map(t.source_id_map.filter(row => row.source_entity === 'catalog.businesses').map(row => [row.target_id, str(row.source_id)]))
  const packages = keyed(t.packages)
  const packsFor = group(t.packages, 'business_id')
  const productContents = group(t.package_contents, 'package_id')
  const prices = group(t.package_price_history, 'package_id')
  const reservations = group(t.reservations, 'business_id')
  const events = group(t.reservation_status_events, 'reservation_id')
  const items = group(t.reservation_items, 'reservation_id')
  const windows = keyed(t.pickup_windows)
  const reviews = keyed(t.complaint_reviews)
  const reviewsFor = group(t.complaint_reviews, 'business_id')
  const trustEvents = group(t.business_trust_events, 'business_id')
  const coupons = new Map(t.compensation_coupons.map(row => [row.complaint_review_id, row]))
  const badgeHistory = group(t.business_badge_history, 'business_id')
  const assignments = group(t.support_assignments, 'staff_id')
  const tickets = group(t.support_tickets, 'business_id')
  const contributions = keyed(t.suspended_contributions)
  const settlementItems = group(t.business_settlement_items ?? [], 'settlement_id')
  const categories = [...new Set(t.packages.map(row => str(row.category)))].sort(tr.compare)
  const transactions = new Map(t.reservations.map(row => {
    const history = [...(events.get(row.id) ?? [])].sort((a,b) => at(a.occurred_at) - at(b.occurred_at))
    const lines = items.get(row.id) ?? []
    const delivered = at(history.find(event => event.status === 'delivered')?.occurred_at)
    const physical = sum(lines, line => num(line.delivered_quantity))
    const gross = row.kind === 'standard' && Number.isFinite(delivered)
      ? sum(lines.filter(line => num(line.unit_price_kurus) > 0), line => num(line.delivered_quantity) * num(line.unit_price_kurus)) : 0
    return [row.id, { row, history, lines, delivered, physical, gross, commission: Math.floor((gross * 15 + 50) / 100) }]
  }))
  type Transaction = NonNullable<ReturnType<typeof transactions.get>>
  function result(entry: Transaction, end: number): Result {
    if (end === demoEnd) return Object.hasOwn(resultNames, str(entry.row.current_status)) ? str(entry.row.current_status) as Result : 'unknown'
    if (entry.history.some(event => event.status === 'no_show' && !Number.isFinite(at(event.occurred_at)))) return 'unknown'
    const status = str(entry.history.filter(event => at(event.occurred_at) < end).at(-1)?.status)
    return Object.hasOwn(resultNames, status) ? status as Result : 'unknown'
  }
  function caseScope(staff: Staff, end: number) {
    if (staff.role !== 'SUPPORT') return null
    return new Set((assignments.get(staff.id) ?? []).filter(row => row.demo ? end === demoEnd && !row.ended_at :
      at(row.assigned_at) < end && !row.unassigned_at && !t.support_assignments.some(next=>next.demo&&next.ticket_id===row.ticket_id) &&
      at(row.assigned_at) <= demoEnd && (!row.ended_at || at(row.ended_at) > demoEnd)).map(row => row.ticket_id))
  }
  function base(staff: Staff, business: Row, range: Window, category: string | null, scope: Set<Row[string]> | null) {
    const related = (tickets.get(business.id) ?? []).filter(row => at(row.opened_at) < range.end && (!scope || scope.has(row.id)))
    if (scope && !related.length) return null
    const accepted = scope && new Set(related.map(row => row.reservation_id))
    const history = (reservations.get(business.id) ?? []).filter(booking => !accepted || accepted.has(booking.id))
      .map(booking => transactions.get(booking.id)!)
      .filter(entry => !category || entry.lines.some(line => packages.get(line.package_id)?.category === category))
    const booked = history.filter(entry => between(at(entry.row.booked_at), range))
    const delivered = history.filter(entry => between(entry.delivered, range))
    const results = outcomes()
    booked.forEach(entry => { results[result(entry, range.end)]++ })
    const completed = results.delivered + results.no_show + results.canceled
    const measured = delivered.filter(entry => {
      const window = windows.get(entry.row.pickup_window_id)
      return window && window.business_id === entry.row.business_id && at(window.verified_at) <= entry.delivered &&
        Number.isFinite(at(window.starts_at)) && at(window.ends_at) > at(window.starts_at)
    })
    const onTime = measured.filter(entry => {
      const window = windows.get(entry.row.pickup_window_id)!
      return entry.delivered >= at(window.starts_at) && entry.delivered <= at(window.ends_at)
    }).length
    const identity = trustAt(business, trustEvents.get(business.id) ?? [], reviews, coupons, range.end === demoEnd ? Infinity : range.end)
    const complaintScope = scope && new Set(related.map(row => row.id))
    const scopedReviews = (reviewsFor.get(business.id) ?? []).filter(row => !complaintScope || complaintScope.has(row.ticket_id))
    const complaintCount = new Set(scopedReviews.filter(row => between(at(row.reviewed_at), range) && verifiedAt(row, range.end))
      .map(row => row.incident_key)).size
    const gross = sum(delivered, row => row.gross), commission = sum(delivered, row => row.commission)
    const change = range.end === demoEnd ? changes?.get(str(business.id)) : undefined
    const physical = sum(delivered, row => row.physical)
    const point: BusinessPoint = {
      id: str(business.id), code: codes.get(business.id) ?? null, name: change?.name ?? str(business.name),
      badge: identity.badge, rating: staff.role === 'SUPPORT' ? null : nullableNum(business.rating_catalog),
      ...(staff.role === 'ADMIN' ? { trust: identity.current } : {}),
      results, reservations: booked.length, physical, success: rate(results.delivered, completed),
      bubble: staff.role === 'ADMIN' ? gross : booked.length,
    }
    return { point, booked, delivered, completed, gross, commission, onTime, measured: measured.length, related, identity, scopedReviews, complaintCount, change }
  }

  function data(staff: Staff, params: URLSearchParams) {
    const range = readOverviewRange(params,asOf)?.range
    const category = params.get('category')
    const badge = params.get('badge')
    if (!range || (badge !== null && !businessBadges.includes(badge as BusinessBadge)) ||
      (category !== null && !categories.includes(category))) return null
    const scope = caseScope(staff, range.end)
    const available = t.businesses.filter(row => at(row.joined_at) < range.end &&
      (!category || (packsFor.get(row.id) ?? []).some(pack => pack.category === category)))
      .flatMap(row => {
        const report = base(staff, row, range, category, scope)
        return report ? [report] : []
      })
    const rows = available.filter(row => !badge || row.point.badge === badge)
    return { range, rows, available }
  }

  function overview(staff: Staff, params: URLSearchParams): BusinessOverview | null {
    const report = data(staff, params)
    if (!report) return null
    const { rows, range, available } = report
    const count = sum(rows, row => row.point.reservations)
    const metrics: BusinessOverview['metrics'] = [
      { label: 'Kapsamdaki işletme', value: rows.length },
      { label: 'Rezervasyon alan işletme', value: rows.filter(row => row.point.reservations > 0).length },
      { label: 'Teslim edilen fiziksel paket', value: sum(rows, row => row.point.physical) },
      { label: 'Teslim başarı oranı', value: rate(sum(rows, row => row.point.results.delivered), sum(rows, row => row.completed)), unit: 'percent' },
    ]
    if (staff.role !== 'SUPPORT') metrics.push({ label: 'İptal oranı', value: rate(sum(rows, row => row.point.results.canceled), count), unit: 'percent' })
    if (staff.role === 'ADMIN') metrics.push({ label: 'Hesaplanan işletme payı', value: sum(rows, row => row.gross - row.commission), unit: 'money' })
    return { from: range.from, to: range.to, partial: range.partial, categories,
      scope: staff.role === 'SUPPORT' ? 'Yetkili vaka işletmeleri ve ilişkili rezervasyonlar' :
        staff.role === 'MARKETING' ? 'Toplu işletme ve kategori performansı' : 'İş ortaklığı performansı',
      bubbleUnit: staff.role === 'ADMIN' ? 'Standart teslim hacmi (TL)' : 'Rezervasyon adedi',
      metrics, rows: rows.map(row => row.point), badges: businessBadges.map(badge => ({
        badge, count: available.filter(row => row.point.badge === badge).length,
      })),
    }
  }

  function list(staff: Staff, params: URLSearchParams): BusinessList | null {
    const report = data(staff, params)
    const query = (params.get('q') ?? '').trim().toLocaleLowerCase('tr')
    const sort = params.get('sort') ?? 'name'
    const page = Number(params.get('page') ?? '1')
    const low = params.get('minTrust'), high = params.get('maxTrust')
    const valid = (value: string | null) => value === null || (/^\d{1,3}$/.test(value) && Number(value) <= 100)
    if (!report || query.length > 100 || !Number.isSafeInteger(page) || page < 1 ||
      !['name','physical','success','trust'].includes(sort) || !valid(low) || !valid(high) ||
      (low !== null && high !== null && Number(low) > Number(high)) ||
      (staff.role !== 'ADMIN' && (low !== null || high !== null || sort === 'trust'))) return null
    const rows = report.rows.map(row => row.point).filter(row => (!query || row.name.toLocaleLowerCase('tr').includes(query) ||
      row.code?.toLocaleLowerCase('tr').includes(query)) && (low === null || (row.trust ?? -1) >= Number(low)) &&
      (high === null || (row.trust ?? Infinity) <= Number(high)))
      .sort((a,b) => (sort === 'physical' ? b.physical - a.physical : sort === 'success' ? (b.success ?? -1) - (a.success ?? -1) :
        sort === 'trust' ? (b.trust ?? -1) - (a.trust ?? -1) : 0) || tr.compare(a.name,b.name))
    const pageSize = 8
    const selected = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)))
    return { rows: rows.slice((selected - 1) * pageSize, selected * pageSize), page: selected, pageSize, total: rows.length }
  }

  function profile(staff: Staff, id: string, params: URLSearchParams): BusinessProfile | null {
    const range = readOverviewRange(params,asOf)?.range
    const business = t.businesses.find(row => row.id === id)
    const category = params.get('category')
    if (!range || !business || at(business.joined_at) >= range.end || (category && !categories.includes(category))) return null
    const row = base(staff, business, range, category, caseScope(staff, range.end))
    if (!row) return null
    const catalog = (badgeHistory.get(id) ?? []).find(row => row.origin === 'catalog')?.badge_code as BusinessBadge | undefined
    const output: BusinessProfile = {
      point: row.point, from: range.from, to: range.to, partnership: row.change?.archived ? 'archived' : str(business.partnership_status),
      catalogBadge: catalog && businessBadges.includes(catalog) ? catalog : null,
      catalogSource: str(business.rating_source) || null,
      standard: row.booked.filter(entry => entry.row.kind === 'standard').length,
      suspended: row.booked.filter(entry => entry.row.kind === 'suspended').length,
      packages: (packsFor.get(id) ?? []).filter(pack => !category || pack.category === category)
        .filter(pack => staff.role !== 'SUPPORT' || row.booked.some(entry => entry.lines.some(line => line.package_id === pack.id)))
        .map(pack => {
          // Observed catalog offer (not historical transaction price).
          const catalogPrice = (prices.get(pack.id) ?? []).find(price => price.kind === 'sale' && !price.effective_at)
          const demand = row.booked.filter(entry => entry.lines.some(line => line.package_id === pack.id)).length
          const physical = sum(row.delivered, entry => sum(entry.lines.filter(line => line.package_id === pack.id), line => num(line.delivered_quantity)))
          return { name: str(pack.name), category: str(pack.category), image: str(pack.image_path),
            contents: [...(productContents.get(pack.id) ?? [])].sort((a,b) => num(a.ordinal) - num(b.ordinal)).map(item => str(item.label)),
            price: nullableNum(catalogPrice?.amount_kurus), reservations: demand, physical }
        }),
    }
    if (staff.role !== 'MARKETING') {
      output.windows = { measured: row.measured, onTime: row.onTime, unknown: row.delivered.length - row.measured }
      output.reservations = row.booked.slice().sort((a,b) => at(b.row.booked_at) - at(a.row.booked_at)).map(entry =>
        ({ id: str(entry.row.id), date: str(entry.row.booked_at), kind: str(entry.row.kind), result: result(entry, range.end) }))
      const currentEnd=range.end===demoEnd?Infinity:range.end
      output.complaints = row.scopedReviews.filter(review =>
        (between(at(review.reviewed_at),range)||(review.demo&&currentEnd===Infinity))&&verifiedAt(review,currentEnd))
        .map(review => {
          const coupon = coupons.get(review.id)
          return { id: str(review.id), date: str(review.reviewed_at), category: ruleFor(review.category)?.label ?? 'Şikâyet',
            status: 'Doğrulanmış', compensation: at(coupon?.approved_at) < currentEnd ? nullableNum(coupon?.percent) : null }
        })
    }
    if (staff.role !== 'ADMIN') return output
    if(t.web_review_signals){
      const counts={positive:0,neutral:0,negative:0}
      for(const signal of t.web_review_signals){
        const sentiment=str(signal.sentiment)
        if(signal.business_id===id&&between(at(signal.occurred_at),range)&&Object.hasOwn(counts,sentiment))
          counts[sentiment as keyof typeof counts]++
      }
      output.webReviews=counts
    }
    output.address = str(business.address) || null
    output.phone = str(business.contact_phone) || null
    if (range.end === demoEnd) output.editVersion = row.change?.version ?? 0
    output.trust = { ...row.identity, reasons: [
      ...(row.identity.current < 94 ? ['Güven puanı 94 rozet eşiğinin altında.'] : []),
      ...(row.complaintCount ? [String(row.complaintCount) + ' doğrulanmış şikâyet seçili dönemde incelendi.'] : []),
    ] }
    const funding = (t.contribution_payment_records ?? []).filter(payment => {
      const pack = packages.get(contributions.get(payment.contribution_id)?.package_id)
      return pack?.business_id === id && (!category || pack.category === category) &&
        ['simulated_paid','paid'].includes(str(payment.status)) && between(at(payment.occurred_at), range)
    })
    const transfers = (t.business_settlements ?? []).filter(entry => entry.business_id === id &&
      entry.status === 'transferred' && entry.external_reference && entry.mode === 'real' && between(at(entry.transferred_at), range))
      .flatMap(row => settlementItems.get(row.id) ?? []).filter(item => item.business_id === id && (!category ||
        transactions.get(item.reservation_id)?.lines.some(line => packages.get(line.package_id)?.category === category)))
    output.finance = { gross: row.gross, commission: row.commission, share: row.gross - row.commission,
      contributions: sum(funding, row => num(row.amount_kurus)),
      transferred: transfers.length ? sum(transfers, row => num(row.gross_kurus) - num(row.commission_kurus)) : null }
    return output
  }

  return { overview, list, profile }
}
