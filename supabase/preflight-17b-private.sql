-- One result set. No function calls into the application, data writes, or personal rows.
with scoped as (
  select c.oid,n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('crm_private','sonlokma_private')
    and c.relkind in ('r','p','v','m')
), routines as (
  select p.*, n.nspname,l.lanname
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid=p.pronamespace
  join pg_catalog.pg_language l on l.oid=p.prolang
  where p.prokind='f' and (n.nspname in ('crm_private','sonlokma_private')
    or (n.nspname='public' and (left(p.proname,4)='crm_' or left(p.proname,9)='sonlokma_'
      or p.proname in ('deliver_order_v1','student_checkout_v1','student_donation_v1','my_rewards_v1'))))
), report as (
  select 'relation'::text as category,format('%I.%I',nspname,relname) as object_name,
    jsonb_build_object('kind',relkind,'rls',relrowsecurity,'force_rls',relforcerowsecurity,
      'anon_select',has_table_privilege('anon',oid,'SELECT'),
      'authenticated_select',has_table_privilege('authenticated',oid,'SELECT'),
      'authenticated_insert',has_table_privilege('authenticated',oid,'INSERT'),
      'authenticated_update',has_table_privilege('authenticated',oid,'UPDATE'),
      'authenticated_delete',has_table_privilege('authenticated',oid,'DELETE')) as detail
  from scoped
  union all
  select 'row_count',format('%I.%I',s.nspname,s.relname),
    jsonb_build_object('rows',case
      when s.relkind='r' and has_table_privilege(s.oid,'SELECT')
           and not pg_catalog.row_security_active(s.oid)
      then (xpath('//row/n/text()',query_to_xml(
        format('select count(*) as n from only %I.%I',s.nspname,s.relname),
        false,false,'')))[1]::text::bigint end,
      'scope',case when s.relkind='p' then 'See individual physical partitions'
        when not has_table_privilege(s.oid,'SELECT') then 'SELECT permission missing'
        when pg_catalog.row_security_active(s.oid) then 'Skipped to avoid executing RLS policy code'
        else 'Physical table only' end)
  from scoped s where s.relkind in ('r','p')
  union all
  select 'column',format('%I.%I.%I',s.nspname,s.relname,a.attname),
    jsonb_build_object('type',pg_catalog.format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull)
  from scoped s join pg_catalog.pg_attribute a on a.attrelid=s.oid
  where a.attnum>0 and not a.attisdropped
  union all
  select 'key',format('%I.%I.%I',s.nspname,s.relname,c.conname),
    jsonb_build_object('kind',c.contype,'definition',pg_catalog.pg_get_constraintdef(c.oid))
  from scoped s join pg_catalog.pg_constraint c on c.conrelid=s.oid
  where c.contype in ('p','u','f')
  union all
  select 'policy',format('%I.%I.%I',schemaname,tablename,policyname),
    jsonb_build_object('roles',roles,'command',cmd,'using_present',qual is not null,'check_present',with_check is not null)
  from pg_catalog.pg_policies where schemaname in ('crm_private','sonlokma_private')
  union all
  select 'function',format('%I.%I(%s)',p.nspname,p.proname,pg_catalog.pg_get_function_identity_arguments(p.oid)),
    jsonb_build_object('result',pg_catalog.pg_get_function_result(p.oid),'security_definer',p.prosecdef,
      'language',p.lanname,'volatility',p.provolatile,
      'has_function_search_path',exists(select 1 from unnest(p.proconfig) setting where setting like 'search_path=%'),
      'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),
      'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),
      'body_indicators',jsonb_build_object(
        'auth_uid',p.prosrc ~* 'auth[[:space:]]*\.[[:space:]]*uid[[:space:]]*\(',
        'staff_or_role',p.prosrc ~* '(^|[^a-z])(role|staff)',
        'access_rejection',p.prosrc ~* '42501|raise[[:space:]]+exception',
        'writes',p.prosrc ~* '\m(insert|update|delete|merge)\M',
        'row_lock',p.prosrc ~* 'for[[:space:]]+(update|no[[:space:]]+key[[:space:]]+update)',
        'idempotency',p.prosrc ~* 'on[[:space:]]+conflict|request_key|idempotenc',
        'delegates_to_private',
          p.prosrc ~* '(crm_private|sonlokma_private)[[:space:]]*\.',
        'dynamic_sql',p.prosrc ~* '\mexecute\M'),
      'catalog_dependencies',coalesce((
        select jsonb_agg(distinct format('%I.%I',dn.nspname,dc.relname))
        from pg_catalog.pg_depend d
        join pg_catalog.pg_class dc on d.refobjid=dc.oid
        join pg_catalog.pg_namespace dn on dc.relnamespace=dn.oid
        where d.classid='pg_catalog.pg_proc'::regclass and d.objid=p.oid
          and d.refclassid='pg_catalog.pg_class'::regclass
          and dn.nspname in ('crm_private','sonlokma_private','public','auth')
      ),'[]'::jsonb))
  from routines p
  union all
  select 'trigger',format('%I.%I.%I',n.nspname,c.relname,t.tgname),
     jsonb_build_object('function',format('%I.%I',f.nspname,p.proname),'state',t.tgenabled)
  from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid=t.tgrelid
  join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  join pg_catalog.pg_proc p on p.oid=t.tgfoid join pg_catalog.pg_namespace f on f.oid=p.pronamespace
  where not t.tgisinternal and (n.nspname in ('crm_private','sonlokma_private')
    or f.nspname in ('crm_private','sonlokma_private')
    or (n.nspname='public' and left(p.proname,4)='crm_'))
  union all
  select 'demo_business',b.id::text,jsonb_build_object('fixture_code',b.fixture_code,'category_id',b.category_id)
  from public.business_profiles b where b.is_demo is true and b.fixture_code is not null
  union all
  select 'demo_product',p.id::text,jsonb_build_object('fixture_code',p.fixture_code,'business_id',p.business_id,'category_id',p.category_id)
  from public.products p where p.is_demo is true and p.fixture_code is not null
  union all
  select 'category',c.id::text,jsonb_build_object('slug',c.slug) from public.categories c
)
select category,object_name,detail from report order by category,object_name;
