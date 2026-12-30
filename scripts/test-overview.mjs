import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadDemoData } from '../server/demoStaff.ts'
import { createOverview } from '../server/overview.ts'

const source = readFileSync('data/generated/sonlokma-crm-expanded.json')
const audit = JSON.parse(readFileSync('data/generated/independent-audit.json', 'utf8'))
const digest = createHash('sha256').update(source).digest('hex')
assert.equal(digest, 'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
assert.ok(JSON.stringify(audit).includes(digest))
const { tables: t, staff } = loadDemoData(process.cwd())
assert.equal(t.students.length, 800)
assert.equal(new Set(t.students.map(row => row.id)).size, 800)
assert.equal(t.reservations.length, 2500)
assert.equal(new Set(t.reservations.map(row => row.id)).size, 2500)

const query = createOverview(t)
const accounts = [...staff.values()]
const forRole = (role, qs = '') => query(accounts.find(account => account.role === role), new URLSearchParams(qs))
const admin = forRole('ADMIN')
const value = (dashboard, key) => dashboard.metrics.find(metric => metric.id === key).value
const chart = (dashboard, key) => dashboard.charts.find(plot => plot.id === key)
const total = rows => rows.reduce((sum, row) => sum + (row.values[0] ?? 0), 0)

// Independent full-period reconciliation from terminal reservations and line items.
const delivered = new Set(t.reservations.filter(row => row.current_status === 'delivered').map(row => row.id))
const deliveredLines = t.reservation_items.filter(line => delivered.has(line.reservation_id))
const grossByBooking = new Map()
for (const line of deliveredLines) if (line.kind === 'standard' && line.unit_price_kurus > 0) {
  grossByBooking.set(line.reservation_id, (grossByBooking.get(line.reservation_id) ?? 0) +
    line.delivered_quantity * line.unit_price_kurus)
}
let gross = 0
let commission = 0
for (const amount of grossByBooking.values()) {
  gross += amount
  commission += Math.round(amount * .15)
}
const frequency = new Map()
for (const row of t.reservations) if (grossByBooking.has(row.id)) {
  frequency.set(row.student_id, (frequency.get(row.student_id) ?? 0) + 1)
}
const repeat = [...frequency.values()].filter(number => number >= 2).length
const physical = deliveredLines.reduce((sum, line) => sum + line.delivered_quantity, 0)
const open = t.support_tickets.filter(row => ['open', 'in_progress'].includes(row.current_status)).length
const contribution = t.contribution_payment_records.filter(row => row.status === 'simulated_paid')
  .reduce((sum, row) => sum + row.amount_kurus, 0)
assert.deepEqual([gross, commission, gross - commission, grossByBooking.size, frequency.size, repeat, physical, contribution, open],
  [19574300, 2936154, 16638146, 1967, 511, 284, 2509, 2673000, 43])
assert.deepEqual(admin.metrics.map(metric => metric.value),
  [gross, commission, frequency.size, frequency.size, physical, gross / grossByBooking.size, repeat / frequency.size * 100, open])
assert.equal(total(chart(admin, 'G01').rows), gross)
assert.equal(chart(admin, 'G01').rows.reduce((sum, row) => sum + (row.values[1] ?? 0), 0), commission)
assert.equal(total(chart(admin, 'G02').rows), frequency.size)
const packs = new Map(t.packages.map(row => [row.id, row.category]))
for (const row of chart(admin, 'G03').rows) {
  assert.equal(row.values[0], new Set(t.reservation_items.filter(line => packs.get(line.package_id) === row.label)
    .map(line => line.reservation_id)).size)
}
assert.deepEqual(chart(admin, 'G04').rows.map(row => row.values[0]), [2206, 120, 149, 25])
assert.deepEqual(chart(admin, 'G05').rows.map(row => row.values[0]), [306, 306, 288, 244])
assert.match(chart(admin, 'G05').note, /26\.730,00/)
const category = chart(admin, 'G03').rows[0].key
const filtered = forRole('ADMIN', new URLSearchParams({ category }).toString())
assert.equal(total(chart(filtered, 'G04').rows), chart(admin, 'G03').rows[0].values[0])
assert.deepEqual(chart(filtered, 'G02').rows, chart(admin, 'G02').rows)

const december = forRole('ADMIN', 'preset=week')
assert.deepEqual([december.range.from, december.range.to, december.range.partial], ['2026-12-18', '2026-12-24', true])
assert.ok(value(december, 'K01') > 0)
assert.equal(chart(december, 'G01').state, 'ready')
const compare = forRole('ADMIN', 'preset=custom&from=2026-10-01&to=2026-10-15')
assert.deepEqual([compare.comparison.from, compare.comparison.to], ['2026-09-16', '2026-09-30'])
assert.ok(compare.metrics.find(metric => metric.id === 'K01').previous > 0)
const compareFinancial = chart(compare, 'G01')
assert.deepEqual(compareFinancial.series, ['Standart hacim', '%15 komisyon', 'Önceki hacim'])
assert.equal(compareFinancial.rows.reduce((sum, row) => sum + row.values[2], 0),
  compare.metrics.find(metric => metric.id === 'K01').previous)
assert.equal(compareFinancial.rows[0].previousFrom, compare.comparison.from)
assert.equal(compareFinancial.rows.at(-1).previousTo, compare.comparison.to)
assert.equal(chart(admin, 'G01').series.length, 2)
assert.equal(chart(forRole('ADMIN', 'preset=week&compare=0'), 'G01').series.length, 2)
assert.equal(chart(forRole('MARKETING', 'preset=week&compare=1'), 'G01'), undefined)
assert.equal(chart(forRole('SUPPORT', 'preset=week&compare=1'), 'G01'), undefined)
const jan = forRole('ADMIN', 'preset=custom&from=2026-01-01&to=2026-01-01')
assert.equal(chart(jan, 'G05').state, 'empty')
assert.equal(value(jan, 'K06'), null)
assert.equal(value(jan, 'K01'), 0)
assert.equal(forRole('ADMIN','preset=custom&from=2026-02-30&to=2026-03-03'), null)
assert.equal(forRole('ADMIN','preset=custom&from=2026-12-25&to=2026-12-24'), null)
assert.equal(forRole('ADMIN','compare=0').comparison, null)
assert.deepEqual(forRole('MARKETING', 'role=ADMIN').metrics.map(metric => metric.id), ['K03','K04','K07'])
assert.deepEqual(forRole('MARKETING').charts.map(row => row.id), ['G02','G03'])
for (const employee of accounts.filter(account => account.role === 'SUPPORT')) {
  const dashboard = query(employee, new URLSearchParams())
  const assigned = new Set(t.support_assignments.filter(row => row.staff_id === employee.id && !row.ended_at)
    .map(row => row.ticket_id))
  assert.equal(value(dashboard, 'K08'), t.support_tickets.filter(row => assigned.has(row.id) &&
    ['open', 'in_progress'].includes(row.current_status)).length)
  assert.deepEqual(dashboard.charts.map(row => row.id), ['G19','G20'])
  assert.equal(query(employee, new URLSearchParams({ category })), null)
  assert.doesNotMatch(JSON.stringify(dashboard), /student_id|staff_id|reservation_id|email|payment/i)
}
console.log('PASS · veri özeti, 8 KPI, 5 grafik, tarih ve karşılaştırma, çapraz filtre, boş/eksik durum ve rol kapsamları.')
