import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import type { Tables } from './demoStaff.ts'

export function eligibleStudent(tables:Tables,student:string,clock:number){
  if(!tables.students.some(row=>row.id===student&&row.account_status==='active'))return false
  const verification=tables.student_verification_events.filter(row=>row.student_id===student&&
    Date.parse(String(row.occurred_at??row.recorded_at))<=clock).sort((a,b)=>
      Date.parse(String(b.occurred_at??b.recorded_at))-Date.parse(String(a.occurred_at??a.recorded_at)))[0]
  if(verification?.status!=='verified')return false
  const delivered=new Set(tables.reservation_status_events.filter(row=>row.status==='delivered'&&Date.parse(String(row.occurred_at))<clock).map(row=>row.reservation_id))
  const own=new Set(tables.reservations.filter(row=>row.student_id===student&&delivered.has(row.id)).map(row=>row.id))
  return tables.reservation_items.filter(row=>own.has(row.reservation_id)).reduce((total,row)=>total+Number(row.delivered_quantity??0),0)>=8
}

// The adapter accepts a server-verified web identity. It is deliberately not mounted on the staff API.
export function openLocalAllocation(path:string,tables:Tables){
  const db=new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS offers(id TEXT PRIMARY KEY, payment_confirmed INTEGER NOT NULL, food_safe INTEGER NOT NULL,
      available INTEGER NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL, price INTEGER NOT NULL CHECK(price=0));
    CREATE TABLE IF NOT EXISTS allocations(id TEXT PRIMARY KEY, unit TEXT NOT NULL UNIQUE REFERENCES offers(id),
      student TEXT NOT NULL, request TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(student,request));`)
  function reserve(identity:{studentId:string;channel:'verified-student-web'},unit:string,request:string,now:number){
    if(identity.channel!=='verified-student-web'||!identity.studentId||!/^[\w-]{8,100}$/.test(request)||!Number.isFinite(now))
      return {status:403}
    db.exec('BEGIN IMMEDIATE')
    try{
      const existing=db.prepare('SELECT id,unit FROM allocations WHERE student=? AND request=?').get(identity.studentId,request)
      if(existing){db.exec('COMMIT');return existing.unit===unit?{status:200,id:String(existing.id)}:{status:409}}
      if(!eligibleStudent(tables,identity.studentId,now)){db.exec('ROLLBACK');return {status:403}}
      const offer=db.prepare(`SELECT id FROM offers WHERE id=? AND payment_confirmed=1 AND food_safe=1 AND available=1
        AND starts<=? AND ends>? AND NOT EXISTS(SELECT 1 FROM allocations WHERE unit=offers.id)`).get(unit,now,now)
      if(!offer){db.exec('ROLLBACK');return {status:409}}
      const id=randomUUID()
      db.prepare('INSERT INTO allocations VALUES(?,?,?,?,?)').run(id,unit,identity.studentId,request,now)
      db.exec('COMMIT')
      return {status:201,id}
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  return {reserve,close:()=>db.close()}
}
