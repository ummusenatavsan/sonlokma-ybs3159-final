import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createReservations,istanbulSlot} from '../server/reservations.ts'
import {loadDemoData} from '../server/demoStaff.ts'

const raw=readFileSync('data/generated/sonlokma-crm-expanded.json')
assert.equal(createHash('sha256').update(raw).digest('hex'),'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
const {tables:t,staff}=loadDemoData(process.cwd())
assert.deepEqual([t.students,t.reservations,t.businesses,t.packages].map(rows=>new Set(rows.map(row=>row.id)).size),[800,2500,11,11])
const service=createReservations(t)
const role=code=>[...staff.values()].find(row=>row.role===code)
const empty=new URLSearchParams(), admin=role('ADMIN'), marketing=role('MARKETING')
const report=service.overview(admin,empty)
assert.equal(report.total,2500)
assert.deepEqual(report.counts,{delivered:2206,canceled:120,no_show:149,reserved:25,unknown:0})
assert.deepEqual(report.byType.map(row=>row.count),[2206,294])
assert.equal(report.counts.canceled/report.total*100,4.8)
assert.equal(report.physical,2509)
assert.deepEqual(report.timely,{delivered:2206,measured:1509,within:1458,outside:51,unknown:697})
assert.deepEqual(report.causes,[{label:'Öğrenci plan değişikliği',count:81},{label:'Bilinmiyor',count:39}])
const axis=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',weekday:'short',hour:'2-digit',hourCycle:'h23'})
const expected=Array.from({length:7},()=>Array(24).fill(0))
for(const row of t.reservations){
 const parts=Object.fromEntries(axis.formatToParts(new Date(row.booked_at)).map(part=>[part.type,part.value]))
 const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(parts.weekday)
 expected[day][Number(parts.hour)]++
}
assert.deepEqual(report.heat,expected)
assert.deepEqual(istanbulSlot(Date.parse('2026-01-04T21:00:00Z')),{day:0,hour:0})
assert.equal(report.trend.reduce((sum,row)=>sum+row.standard+row.suspended,0),2500)
const slot='0:18'
const selected=service.overview(admin,new URLSearchParams({slot}))
assert.equal(selected.total,expected[0][18])
assert.equal(service.list(admin,new URLSearchParams({slot})).total,selected.total)
assert.equal(service.overview(admin,new URLSearchParams('mode=delivered')).total,2206)
const page1=service.list(admin,empty),page2=service.list(admin,new URLSearchParams('page=2'))
assert.equal(page1.rows.length,12)
assert.ok(!page1.rows.some(row=>page2.rows.some(other=>other.id===row.id)))
const entry=page1.rows[0]
assert.ok(service.list(admin,new URLSearchParams({q:entry.code})).rows.some(row=>row.id===entry.id))
assert.ok(service.list(admin,new URLSearchParams({q:entry.student})).rows.some(row=>row.id===entry.id))
assert.equal(service.list(admin,new URLSearchParams('type=suspended&status=delivered')).rows.every(row=>row.type==='suspended'&&row.status==='delivered'),true)
const profiles=t.reservations.map(row=>service.profile(admin,row.id,empty))
assert.equal(profiles.reduce((sum,row)=>sum+row.finance.gross,0),19574300)
assert.equal(profiles.reduce((sum,row)=>sum+row.finance.commission,0),2936154)
assert.equal(profiles.reduce((sum,row)=>sum+row.finance.share,0),16638146)
assert.ok(profiles.filter(row=>row.type==='suspended').every(row=>row.finance.price===0&&row.finance.paid===0&&row.finance.commission===0))
assert.ok(profiles.every(row=>row.lines.length&&row.timeline.length))
assert.ok(profiles.some(row=>row.allocation?.legacy>0))
assert.ok(profiles.some(row=>row.timeline.some(event=>event.date===null)))
assert.equal(service.list(marketing,empty),null)
assert.equal(service.profile(marketing,entry.id,empty),null)
assert.equal(service.overview(marketing,empty).timely,undefined)
for(const person of [...staff.values()].filter(row=>row.role==='SUPPORT')){
 const assigned=new Set(t.support_assignments.filter(row=>row.staff_id===person.id&&!row.ended_at).map(row=>row.ticket_id))
 const ids=new Set(t.support_tickets.filter(row=>assigned.has(row.id)&&row.reservation_id).map(row=>row.reservation_id))
 assert.equal(service.list(person,empty).total,ids.size)
 for(const id of ids){const row=service.profile(person,id,empty);assert.equal(row.finance,undefined);assert.equal(row.amount,undefined);assert.ok(row.lines.every(line=>line.price===undefined))}
 assert.equal(service.profile(person,t.reservations.find(row=>!ids.has(row.id)).id,empty),null)
}
console.log('PASS · SHA-256, rezervasyon sayıları, İstanbul ısı haritası, finans, pencere, liste, profil ve kapsam.')

