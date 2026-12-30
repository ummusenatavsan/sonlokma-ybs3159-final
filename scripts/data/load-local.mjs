import { spawnSync } from 'node:child_process'
import { localAuthHarness } from './local-auth-harness.mjs'
import { readdirSync,readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { hash,root } from './seed-core.mjs'
import { validate } from './validate-seed.mjs'
import { verifyConnectedSql,verifyEmptyProjection } from './test-connected-sql.mjs'
import { createRfm } from '../../server/rfm.ts'

// Dry-run uses embedded PostgreSQL. Apply accepts only the designated loopback test database.
if(!process.argv[2])throw Error('Yerel PGlite modül dosyasının yolunu verin')
const {PGlite}=await import(pathToFileURL(resolve(process.argv[2])).href)
const bytes=readFileSync(new URL('data/generated/sonlokma-crm-expanded.json',root))
const fingerprint=hash(bytes)
assert.equal(fingerprint,'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
const bundle=JSON.parse(bytes)
const mode=process.argv[3]??'--dry-run'
if (!['--dry-run','--apply-local','--emit-reviewed-sql'].includes(mode)) throw Error('Geçersiz aktarım kipi')
const report=(...args)=>(mode==='--emit-reviewed-sql'?console.error:console.log)(...args)
const statements=[]
const verifications=[]
validate(bundle)
const db=new PGlite()
const dir=new URL('supabase/migrations/',root)
try{
  await db.exec(localAuthHarness)
  for(const file of readdirSync(dir).filter(x=>x.endsWith('.sql')).sort()){
    await db.exec(readFileSync(new URL(file,dir),'utf8'))
    report('PASS migration '+file)
  }
  if(mode!=='--emit-reviewed-sql')await verifyEmptyProjection(db)
  const edges=(await db.query(`select distinct child.relname child,parent.relname parent
    from pg_constraint fk join pg_class child on child.oid=fk.conrelid
    join pg_class parent on parent.oid=fk.confrelid
    where fk.contype='f' and fk.connamespace='crm'::regnamespace`)).rows
  const defs=new Set((await db.query("select tablename from pg_tables where schemaname='crm'")).rows.map(x=>x.tablename))
  const remaining=new Set(Object.keys(bundle.tables))
  async function insert(tx,table,rows){
    assert.ok(defs.has(table))
    const columnSet=new Set((await tx.query(`select column_name from information_schema.columns
      where table_schema='crm' and table_name=$1`,[table])).rows.map(r=>r.column_name))
    const groups=Map.groupBy(rows,row=>Object.keys(row).sort().join(','))
    for(const [keys,group] of groups){
      const columns=keys.split(',')
      assert.ok(columns.every(c=>columnSet.has(c)),table+': bilinmeyen sütun')
      const names=columns.map(c=>'"'+c+'"').join(', ')
      const relation='crm."'+table+'"'
      const recordset=' from jsonb_populate_recordset(null::'+relation+',$1::jsonb)'
      const sql='insert into '+relation+' ('+names+') select '+names+recordset
      const payload=JSON.stringify(group)
      assert.ok(!payload.includes('$crm_seed$'))
      const quote=statement=>statement.replace('$1',()=>'$crm_seed$'+payload+'$crm_seed$')
      statements.push(quote(sql)+';')
      verifications.push(quote('select 1 / (not exists(select '+names+recordset+
        ' except select '+names+' from '+relation+'))::int;'))
      await tx.query(sql,[payload])
    }
  }
  await db.transaction(async tx=>{
    const republished=new Set(bundle.tables.suspended_package_events.filter(e=>e.event_kind==='republished').map(e=>e.unit_id))
    const retryAllocations=bundle.tables.suspended_package_allocations.filter(a=>republished.has(a.unit_id)&&a.outcome!=='no_show')
    const retryIds=new Set(retryAllocations.map(a=>a.id))
    const delayed=new Set(['suspended_package_allocations','suspended_package_events','allocation_requests'])
    for(const name of delayed)remaining.delete(name)
    while(remaining.size){
      const ready=[...remaining].filter(table=>!edges.some(e=>e.child===table&&remaining.has(e.parent)))
      if(!ready.length)throw Error('FK sıralaması çözülmedi')
      for(const table of ready){
        await insert(tx,table,bundle.tables[table])
        remaining.delete(table)
      }
    }
    await insert(tx,'suspended_package_allocations',bundle.tables.suspended_package_allocations.filter(a=>!retryIds.has(a.id)))
    await insert(tx,'suspended_package_events',bundle.tables.suspended_package_events.filter(e=>!retryIds.has(e.allocation_id)))
    await insert(tx,'suspended_package_allocations',retryAllocations)
    await insert(tx,'suspended_package_events',bundle.tables.suspended_package_events.filter(e=>retryIds.has(e.allocation_id)))
    await insert(tx,'allocation_requests',bundle.tables.allocation_requests)
  })
  const counts=[]
  let total=0
  for(const [table,rows] of Object.entries(bundle.tables)){
    const n=(await db.query('select count(*)::int n from crm."'+table+'"')).rows[0].n
    assert.equal(n,rows.length,table)
    counts.push('select 1 / ((select count(*) from crm."'+table+'")='+n+')::int;')
    total+=n
  }
  const sales=(await db.query(`select count(*)::int n, sum(gross_kurus)::text gross,
    sum(round(gross_kurus*0.15))::text commission from crm.standard_delivered_sales`)).rows[0]
  assert.equal(sales.n,bundle.derived.finance.sales.length)
  assert.equal(Number(sales.gross),bundle.derived.finance.standardGrossKurus)
  assert.equal(Number(sales.commission),bundle.derived.finance.commissionKurus)
  const sqlReconciliation=counts.concat(verifications).join('\n')
  // Run the same exact-row reconciliation that the repeat branch uses on a local database.
  await db.exec(sqlReconciliation)
  const names=['students','reservations','reservation_items','reservation_status_events','payment_records','promotion_redemptions','packages']
  const snapshot=Object.fromEntries(await Promise.all(names.map(async name=>[name,
    (await db.query('select to_jsonb(t) as row from crm."'+name+'" t')).rows.map(entry=>entry.row)])))
  const cutoff=Date.parse('2026-12-24T12:00:00+03:00')
  const scored=t=>{const rfm=createRfm(t);return t.students.filter(row=>rfm.score(row.id,0,cutoff)).length}
  const reserved=bundle.tables.reservations
  const delivered=new Set(reserved.filter(row=>row.current_status==='delivered').map(row=>row.id))
  const physical=bundle.tables.reservation_items.filter(row=>delivered.has(row.reservation_id))
    .reduce((sum,row)=>sum+row.delivered_quantity,0)
  const database=(await db.query(`select count(distinct r.id)::int delivered,sum(i.delivered_quantity)::int physical
    from crm.reservations r join crm.reservation_items i on i.reservation_id=r.id where r.current_status='delivered'`)).rows[0]
  assert.deepEqual(database,{delivered:delivered.size,physical})
  assert.equal(scored(snapshot),scored(bundle.tables))
  report(JSON.stringify({fingerprint,students:snapshot.students.length,reservations:new Set(reserved.map(r=>r.id)).size,
    businesses:bundle.tables.businesses.length,packages:snapshot.packages.length,volunteers:bundle.tables.volunteers.length,
    contributions:bundle.tables.suspended_contributions.length,tickets:bundle.tables.support_tickets.length,
    campaigns:bundle.tables.campaigns.length,...database,grossKurus:Number(sales.gross),
    commissionKurus:Number(sales.commission),rfm:scored(snapshot)}))
  if(mode==='--apply-local'){
    if(process.env.CRM_ISOLATED_TEST_IMPORT!=='YES') throw Error('CRM_ISOLATED_TEST_IMPORT=YES gerekli')
    const anchors=['students','reservations','staff_profiles','volunteers','source_batches']
    const empty=anchors.map(name=>'not exists(select 1 from crm.'+name+')').join(' and ')
    const sql=[
      'begin;', 'select pg_advisory_xact_lock(17241701);',
      "select 1 / (coalesce(current_setting('sonlokma.isolated_test',true),'')='on')::int;",
      'select ('+empty+') as first_seed \\gset',
      '\\if :first_seed',...statements,'\\endif',sqlReconciliation,'commit;',
    ].join('\n')
    const localEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^PG/i.test(key)))
    const result=spawnSync('psql',['-X','--no-password','--set','ON_ERROR_STOP=1','-h','127.0.0.1','-p','54322','-U','postgres','-d','postgres','-q'],{
      input:sql,encoding:'utf8',env:{...localEnv,PGPASSWORD:process.env.PGPASSWORD??'',PGHOSTADDR:'127.0.0.1',PGSSLMODE:'disable'},
    })
    if(result.error||result.status!==0)throw Error('Yerel psql aktarımı başarısız oldu. Yerel veritabanı ayarlarını ve yalıtım işaretini kontrol edin.')
    console.log('PASS · İzole PostgreSQL aktarımı veya birebir tekrar mutabakatı')
  }
  if(mode==='--emit-reviewed-sql'){
    // Offline artifact only. A separate review must choose the authoritative destination schema.
    const empty=Object.keys(bundle.tables).map(name=>'not exists(select 1 from crm."'+name+'")').join(' and ')
    const sql=[
      '-- Reviewed CRM historical archive only. Does not configure connected mode.',
      '\\set ON_ERROR_STOP on',
      'begin;',
      'select pg_advisory_xact_lock(17241701);',
      `select 1 / (coalesce(current_setting('sonlokma.approved_archive_sha256',true),'')='${fingerprint}')::int;`,
      'select ('+empty+') as first_seed \\gset',
      '\\if :first_seed',...statements,'\\endif',sqlReconciliation,'commit;',
    ].join('\n')
    process.stdout.write(sql+'\n')
  }
  report('PASS '+total+' satır, '+Object.keys(bundle.tables).length+' dolu tablo, PostgreSQL hacim ve komisyon mutabakatı')
  if(mode!=='--emit-reviewed-sql')await verifyConnectedSql(db)
}finally{
  await db.close()
}

