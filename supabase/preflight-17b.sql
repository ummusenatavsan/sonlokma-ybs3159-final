
-- Run only as a query in the intended project's Dashboard. No writes and no user rows.
begin read only;
select current_setting('server_version') as postgres_version, to_regnamespace('crm') is not null as crm_schema_exists,
  to_regclass('supabase_migrations.schema_migrations') is not null as migration_history_exists,
  to_regclass('auth.users') is not null as auth_users_exists,
  case when to_regnamespace('crm') is not null then has_schema_privilege('authenticated','crm','USAGE') end as authenticated_crm_usage;
select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls,c.relforcerowsecurity as forced_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','crm') and c.relkind in ('r','p') order by 1,2;
select table_schema,table_name,column_name,udt_schema,udt_name,is_nullable
from information_schema.columns where table_schema in ('public','crm') order by 1,2,ordinal_position;
select n.nspname as schema_name,c.relname as table_name, k.conname,pg_get_constraintdef(k.oid) as definition
from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','crm') order by 1,2,3;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname in ('public','crm') order by 1,2,3;
select n.nspname as schema_name,t.typname,array_agg(e.enumlabel order by e.enumsortorder) as values
from pg_type t join pg_namespace n on n.oid=t.typnamespace join pg_enum e on e.enumtypid=t.oid
where n.nspname in ('public','crm') group by 1,2 order by 1,2;
select n.nspname as schema_name,p.proname,pg_get_function_identity_arguments(p.oid) as arguments,p.prosecdef,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','crm') and p.prokind='f' order by 1,2,3;
select n.nspname as schema_name,c.relname as table_name,t.tgname,pg_get_triggerdef(t.oid) as definition
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal and (n.nspname in ('public','crm') or (n.nspname='auth' and c.relname='users'))
order by 1,2,3;
select table_schema,table_name,grantee,privilege_type from information_schema.table_privileges
where table_schema in ('public','crm') and grantee in ('PUBLIC','anon','authenticated') order by 1,2,3,4;
rollback;
