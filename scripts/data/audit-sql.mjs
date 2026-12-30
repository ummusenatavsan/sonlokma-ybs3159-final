import { localAuthHarness } from './local-auth-harness.mjs'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function runSqlAudit(packagePath,{t,root,totals}) {
  const checks=[]
  const add=(id,purpose,expected,observed,offenders=[],resolution='Şema ve kaynak izdüşümünü birlikte incele.')=>
    checks.push({id,purpose,expected,observed,affected:offenders.length,sampleIds:offenders.slice(0,5),
      status:offenders.length?'FAIL':'PASS',resolution})
  const {PGlite}=await import(pathToFileURL(resolve(packagePath)).href)
  const db=new PGlite()
  const migrations=new URL('supabase/migrations/',root)
  try {
    await db.exec(localAuthHarness)
  for(const filename of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
      await db.exec(readFileSync(new URL(filename,migrations),'utf8'))
    }
    const schema=(await db.query(`select table_name,column_name,data_type,udt_name,is_nullable,column_default
      from information_schema.columns where table_schema='crm'`)).rows
    const cols=Map.groupBy(schema,r=>r.table_name)
    const malformed=[]
    const valid=(c,value)=>{
      if(value==null)return c.is_nullable==='YES'||(value===undefined&&c.column_default!==null)
      if(c.data_type==='boolean')return typeof value==='boolean'
      if(['integer','bigint','smallint'].includes(c.data_type))return Number.isSafeInteger(value)
      if(c.data_type==='numeric')return Number.isFinite(value)
      if(c.data_type==='timestamp with time zone')return typeof value==='string'&&Number.isFinite(Date.parse(value))
      if(c.data_type==='uuid')return typeof value==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)
      return c.data_type!=='text'||typeof value==='string'
    }
    for(const [table,rows] of Object.entries(t)){
      const fields=cols.get(table)??[]
      for(const row of rows){
        if(!fields.length||fields.some(c=>!valid(c,row[c.column_name]))||
          Object.keys(row).some(k=>!fields.some(c=>c.column_name===k)))malformed.push(row.id)
      }
    }
    add('B11','Şema alan tipi, default ve zorunluluk','Tüm JSON satırları PostgreSQL katalog tiplerine uyar',
      {schemaTables:cols.size,checkedRows:Object.values(t).flat().length},malformed)
    const edges=(await db.query(`select distinct child.relname child,parent.relname parent
      from pg_constraint fk join pg_class child on child.oid=fk.conrelid
      join pg_class parent on parent.oid=fk.confrelid
      where fk.contype='f' and fk.connamespace='crm'::regnamespace`)).rows
    const loaded=new Set()
    const deferred=['suspended_package_allocations','suspended_package_events','allocation_requests']
    const names=Object.keys(t).filter(k=>!deferred.includes(k))
    const writeRows=async (tx,table,rows)=>{
      if(!cols.has(table))throw Error('Bilinmeyen tablo '+table)
      const shapes=Map.groupBy(rows,row=>Object.keys(row).sort().join(','))
      for(const [shape,list] of shapes){
        const fields=shape.split(',')
        if(fields.some(field=>!cols.get(table).some(c=>c.column_name===field)))throw Error('Bilinmeyen alan: '+table)
        const sqlFields=fields.map(f=>'"'+f+'"').join(',')
        await tx.query('insert into crm."'+table+'" ('+sqlFields+') select '+sqlFields+
          ' from jsonb_populate_recordset(null::crm."'+table+'",$1::jsonb)',[JSON.stringify(list)])
      }
    }
    try {
      await db.transaction(async tx=>{
        while(loaded.size<names.length){
          const ready=names.filter(k=>!loaded.has(k)&&edges.filter(e=>e.child===k).every(e=>!names.includes(e.parent)||loaded.has(e.parent)))
          if(!ready.length)throw Error('FK döngüsü')
          for(const k of ready){await writeRows(tx,k,t[k]);loaded.add(k)}
        }
        const retryPairs=t.suspended_package_events.filter(e=>e.event_kind==='republished')
        const after=new Set(t.suspended_package_allocations.filter(a=>retryPairs.some(e=>e.unit_id===a.unit_id&&Date.parse(e.occurred_at)<Date.parse(a.allocated_at))).map(a=>a.id))
        await writeRows(tx,deferred[0],t[deferred[0]].filter(a=>!after.has(a.id)))
        await writeRows(tx,deferred[1],t[deferred[1]].filter(e=>!after.has(e.allocation_id)))
        await writeRows(tx,deferred[0],t[deferred[0]].filter(a=>after.has(a.id)))
        await writeRows(tx,deferred[1],t[deferred[1]].filter(e=>after.has(e.allocation_id)))
        await writeRows(tx,deferred[2],t[deferred[2]])
      })
      add('QL01','FK, CHECK, PK, UNIQUE ve kanıt trigger’ları','57 tablolu migration ve 50 dolu tablo commit’i başarılı',
        {rows:Object.values(t).flat().length,tables:Object.keys(t).length})
    }catch(e){
      add('QL01','İzole veri yükleme','Commit başarılı',{error:e.message,detail:e.detail},[e.constraint??e.code??'load'])
      checks.push({id:'QL02',purpose:'Bağımsız SQL finans',expected:'JSON ile eşleşme',observed:'Yükleme başarısız.',
        affected:null,sampleIds:[],status:'NOT RUN',resolution:'Yükleme hatasını gider.'})
      return checks
    }
    const sql=(await db.query(`with receipt as (
      select r.id, sum(i.unit_price_kurus::numeric*i.delivered_quantity) as amount
      from crm.reservations r join crm.reservation_items i on i.reservation_id=r.id
      where r.kind='standard' and r.current_status='delivered' and i.delivered_quantity>0 and i.unit_price_kurus>0
      group by r.id)
      select sum(amount)::text gross, sum(round(amount*15/100))::text fee,
      (select sum(amount_kurus)::text from crm.contribution_payment_records where status='simulated_paid') donations
      from receipt`)).rows[0]
    add('QL02','Ham tablolardan bağımsız SQL finans','Hacim, komisyon, katkı JSON yeniden hesapla eşleşir',sql,
      ['gross','fee','donations'].filter(k=>Number(sql[k])!==totals[k]))
  } finally {
    await db.close()
  }
  return checks
}

