
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hash, root } from './seed-core.mjs'
import { validate } from './validate-seed.mjs'

const bytes=readFileSync(new URL('data/generated/sonlokma-crm-expanded.json',root))
const fingerprint=hash(bytes)
assert.equal(fingerprint,'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49')
const bundle=JSON.parse(bytes)
validate(bundle)
const t=bundle.tables
// Keep historical relationships. No historical profile becomes an Auth account.
for(const table of ['students','volunteers','staff_profiles']){
  t[table]=t[table].map(({auth_user_id,email,...rest})=>rest)
}
const memberships=new Map(t.staff_roles.filter(row=>!row.revoked_at).map(row=>[row.staff_id,row.role_id]))
const roles=new Map(t.roles.map(row=>[row.id,row.code]))
t.staff_profiles=t.staff_profiles.map(({display_name,...row})=>({...row,role:roles.get(memberships.get(row.id))}))
const json=JSON.stringify(t)
assert.ok(!json.includes('$sunum_history$')&&!json.includes('$load_sunum_archive$'))
const data='$sunum_history$'+json+'$sunum_history$::jsonb'
process.stdout.write(`-- SonLokma-Sunum, only after the hosted read bridge and explicit operator approval.
begin;
select pg_advisory_xact_lock(17241701);
select 1 / (coalesce(current_setting('sonlokma.approved_archive_sha256',true),'')='${fingerprint}')::int;
do $load_sunum_archive$
declare payload jsonb := ${data};
begin
  insert into crm_private.sonlokma_crm_history(fingerprint,tables)
  values('${fingerprint}',payload) on conflict(fingerprint) do nothing;
  if not exists(select 1 from crm_private.sonlokma_crm_history
    where fingerprint='${fingerprint}' and tables=payload) then
    raise exception 'Archive contents differ from the approved input';
  end if;
end;
$load_sunum_archive$;
commit;
`)
