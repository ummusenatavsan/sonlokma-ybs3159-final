import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createStudents } from '../server/students.ts'
import { loadDemoData } from '../server/demoStaff.ts'
import { badgeFor, lifeFor } from '../src/domain/students.ts'

const file = readFileSync('data/generated/sonlokma-crm-expanded.json')
assert.equal(createHash('sha256').update(file).digest('hex'), 'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
const { tables, staff } = loadDemoData(process.cwd())
assert.equal(new Set(tables.students.map(row => row.id)).size, 800)
assert.equal(new Set(tables.reservations.map(row => row.id)).size, 2500)
assert.deepEqual([2,3,7,8,14,15].map(count => badgeFor(count).threshold), [0,3,3,8,8,15])
assert.deepEqual([null,44,45,59,60,61].map(lifeFor), ['never','recent','risk','risk','passive','passive'])
const service = createStudents(tables)
const admin = [...staff.values()].find(row => row.role === 'ADMIN')
const marketing = [...staff.values()].find(row => row.role === 'MARKETING')
const empty = new URLSearchParams()
const target = service.overview(admin, empty)
assert.deepEqual(target.metrics.map(row => row.value), [800, 511, 356, 284 / 511 * 100, 289, 104, 104])
assert.deepEqual(target.badges.map(row => row.count), [591,105,36,68])
assert.deepEqual(target.lifecycle.map(row => row.count), [124,31,356,289])
assert.equal(target.lifecycle.reduce((sum, row) => sum + row.count, 0), 800)

const historical = new URLSearchParams('preset=custom&from=2026-01-01&to=2026-06-30')
const cutoff = Date.parse('2026-07-01T00:00:00+03:00')
const historicalStudents = tables.students.filter(row => Date.parse(row.created_at) < cutoff)
const delivered = new Set(tables.reservation_status_events.filter(row =>
  row.status === 'delivered' && Date.parse(row.occurred_at) < cutoff).map(row => row.reservation_id))
const physical = new Map()
const bookIndex = new Map(tables.reservations.map(row => [row.id, row]))
for (const item of tables.reservation_items) {
  if (!delivered.has(item.reservation_id)) continue
  const row = bookIndex.get(item.reservation_id)
  physical.set(row.student_id, (physical.get(row.student_id) ?? 0) + item.delivered_quantity)
}
const historicBadge = historicalStudents.map(row => badgeFor(physical.get(row.id) ?? 0).id)
const snapshot = service.overview(admin, historical)
for (const bucket of snapshot.badges) assert.equal(bucket.count, historicBadge.filter(code => code === bucket.key).length)
assert.notDeepEqual(snapshot.badges.map(row => row.count), target.badges.map(row => row.count))
const packageCategories = new Map(tables.packages.map(row => [row.id, row.category]))
const validPaidBookings = new Set(tables.reservations.filter(row => row.kind === 'standard' && row.current_status === 'delivered').map(row => row.id))
for (const [i, category] of target.matrix.categories.entries()) {
  const expected = tables.reservation_items.filter(item =>
    validPaidBookings.has(item.reservation_id) && item.unit_price_kurus > 0 && packageCategories.get(item.package_id) === category)
    .reduce((sum, item) => sum + item.delivered_quantity, 0)
  assert.equal(target.matrix.rows.reduce((sum, row) => sum + row.counts[i], 0), expected)
}
const matches = service.list(admin, new URLSearchParams('badge=sonlokma-elcisi&life=passive&page=2&sort=physical'))
assert.ok(matches.rows.length > 0 && matches.rows.length <= 12)
assert.ok(matches.rows.every(row => row.badge === 'sonlokma-elcisi' && row.life === 'passive'))
const firstPage = service.list(admin, empty)
const secondPage = service.list(admin, new URLSearchParams('page=2'))
assert.equal(firstPage.total, 800)
assert.equal(secondPage.page, 2)
assert.ok(!firstPage.rows.some(row => secondPage.rows.some(other => row.id === other.id)))
const id = firstPage.rows[0].id
assert.equal(service.list(admin, new URLSearchParams({ q: id })).rows[0].id, id)
assert.ok(service.list(admin, new URLSearchParams({ q: firstPage.rows[0].name })).rows.some(row => row.id === id))
assert.ok(service.list(admin, new URLSearchParams('verification=pending&after=2026-05-01')).rows
  .every(row => row.verification === 'pending' && row.lastPaid >= '2026-05-01'))

const profile = service.profile(admin, id, empty)
assert.equal(profile.id, id)
assert.equal(profile.reservations.length, tables.reservations.filter(row => row.student_id === id).length)
assert.equal(profile.privateAnalytics.consents.length, tables.communication_consents.filter(row => row.student_id === id).length)
assert.equal(profile.privateAnalytics.badgeHistory.at(-1).badge, profile.badge)
assert.equal(service.list(marketing, empty), null)
assert.equal(service.profile(marketing, id, empty), null)
assert.doesNotMatch(JSON.stringify(service.overview(marketing, empty)), /display_name|gross|student_id|email|reservations/)
for (const support of [...staff.values()].filter(row => row.role === 'SUPPORT')) {
  const ids = new Set(tables.support_assignments.filter(row => row.staff_id === support.id && !row.ended_at).map(row => row.ticket_id))
  const cases = tables.support_tickets.filter(row => ids.has(row.id) && row.student_id)
  const scoped = new Set(cases.map(row => row.student_id))
  assert.equal(service.list(support, empty).total, scoped.size)
  for (const id of scoped) {
    const result = service.profile(support, id, empty)
    assert.equal(result.privateAnalytics, undefined)
    assert.ok(result.support.every(row => ids.has(row.id)))
    assert.ok(result.reservations.every(row => cases.some(ticket => ticket.reservation_id === row.id)))
  }
  assert.equal(service.profile(support, tables.students.find(row => !scoped.has(row.id)).id, empty), null)
}
console.log('PASS · Öğrenci bütünlüğü, eşikler, tarihsel rozet, segment, matris, liste, profil ve satır kapsamı.')

