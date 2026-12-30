import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,dirname,basename } from 'node:path'
import { Worker } from 'node:worker_threads'
import { openLocalAllocation } from '../server/suspendedAllocation.ts'
import { volunteerSegment } from '../server/suspended.ts'

const dir=mkdtempSync(join(tmpdir(),'sonlokma-allocation-'))
const path=join(dir,'test.sqlite')
const now=Date.parse('2026-12-24T10:00:00+03:00')
const before=new Date(now-60_000).toISOString()
const students=['eligible-1','eligible-2','below-threshold','not-verified']
const tables={
  students:students.map(id=>({id,account_status:'active'})),
  student_verification_events:students.slice(0,3).map(student_id=>({student_id,status:'verified',occurred_at:before})),
  reservations:students.map((student_id,index)=>({id:'r'+index,student_id})),
  reservation_status_events:students.map((_,index)=>({reservation_id:'r'+index,status:'delivered',occurred_at:before})),
  reservation_items:students.map((_,index)=>({reservation_id:'r'+index,delivered_quantity:index===2?7:8}))
}
const reserve=(adapter,studentId,unit,request)=>adapter.reserve({studentId,channel:'verified-student-web'},unit,request,now)
function compete(studentId,key){
  const source=new URL('../server/suspendedAllocation.ts',import.meta.url).href
  return new Promise((resolve,reject)=>{
    const code=`const {parentPort,workerData}=require('node:worker_threads');
      (async()=>{const {openLocalAllocation}=await import(workerData.source);
        const adapter=openLocalAllocation(workerData.path,workerData.tables);
        try{parentPort.postMessage(adapter.reserve({studentId:workerData.studentId,channel:'verified-student-web'},
          'race-unit',workerData.key,workerData.now))}finally{adapter.close()}
      })().catch(error=>{throw error});`
    const worker=new Worker(code,{eval:true,workerData:{source,path,tables,now,studentId,key}})
    let result
    worker.on('message',value=>{result=value})
    worker.on('error',reject)
    worker.on('exit',code=>code===0&&result?resolve(result):reject(Error('Worker '+code)))
  })
}
try{
  const adapter=openLocalAllocation(path,tables)
  const provision=new DatabaseSync(path)
  const add=provision.prepare('INSERT INTO offers VALUES(?,?,?,?,?,?,0)')
  add.run('race-unit',1,1,1,now-1,now+3600000)
  add.run('unpaid',0,1,1,now-1,now+3600000)
  add.run('expired',1,1,1,now-3600000,now)
  add.run('unsafe',1,0,1,now-1,now+3600000)
  provision.close()
  try{
    assert.equal(reserve(adapter,'below-threshold','race-unit','below-001').status,403)
    assert.equal(reserve(adapter,'not-verified','race-unit','unverified-001').status,403)
    for(const unit of ['unpaid','expired','unsafe'])assert.equal(reserve(adapter,'eligible-1',unit,'invalid-'+unit).status,409)
    const results=await Promise.all([compete('eligible-1','request-a'),compete('eligible-2','request-b')])
    assert.deepEqual(results.map(row=>row.status).sort(),[201,409])
    const winner=results.findIndex(row=>row.status===201)
    const {id}=results[winner]
    assert.deepEqual(reserve(adapter,students[winner],'race-unit',winner===0?'request-a':'request-b'),{status:200,id})
    assert.equal(reserve(adapter,students[winner],'unpaid',winner===0?'request-a':'request-b').status,409)
    assert.equal(volunteerSegment(89,3),'risk')
    assert.equal(volunteerSegment(90,3),'passive')
    assert.equal(volunteerSegment(null,0),'never')
    console.log('PASS · İki bağımsız bağlantı, tek tahsis, idempotent tekrar, 8 teslim eşiği, doğrulama ve geçerli teklif.')
  }finally{adapter.close()}
}finally{
  if(dirname(dir)===tmpdir()&&basename(dir).startsWith('sonlokma-allocation-'))rmSync(dir,{recursive:true,force:true})
}
