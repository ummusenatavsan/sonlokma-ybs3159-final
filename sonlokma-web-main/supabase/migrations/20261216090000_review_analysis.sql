-- İzinli kaynağın anonim yorum anahtarı. Metin, yazar ve puan tutulmaz.
create table sonlokma_private.review_signals (
  business_id uuid references public.business_profiles(id) on delete cascade,
  review_id uuid not null,
  occurred_at timestamptz not null check(isfinite(occurred_at)),
  revision bigint not null check(revision>0),
  permitted boolean not null,
  sentiment text check(sentiment in ('positive','neutral','negative')),
  topics jsonb not null check(jsonb_typeof(topics)='object' and
    topics-array['taste','value','service','hygiene','packaging','pickup']::text[]='{}'::jsonb),
  check((permitted and sentiment is not null) or
    (not permitted and sentiment is null and topics='{}'::jsonb)),
  primary key(business_id,review_id)
);
alter table sonlokma_private.review_signals enable row level security;
revoke all on sonlokma_private.review_signals from public,anon,authenticated,service_role;

-- İşletme ve izin bilgilerini sadece yetkili kaynak iletir. Eski sürüm izni geri açamaz.
create function public.record_review_signal_v1(shop uuid, source_id uuid, occurred timestamptz,
  source_revision bigint, allowed boolean, tone text, labels jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if allowed and exists(select from jsonb_each_text(labels) where value is null
    or value not in ('positive','negative','neutral')) then raise exception 'invalid_signal'; end if;
  insert into sonlokma_private.review_signals as current_row
    values(shop,source_id,occurred,source_revision,allowed,case when allowed then tone end,
      case when allowed then labels else '{}'::jsonb end)
  on conflict(business_id,review_id) do update set
    revision=excluded.revision,permitted=excluded.permitted,sentiment=excluded.sentiment,
    topics=excluded.topics,occurred_at=excluded.occurred_at
  where excluded.revision>current_row.revision;
  return found;
end $$;
revoke all on function public.record_review_signal_v1(uuid,uuid,timestamptz,bigint,boolean,text,jsonb)
 from public,anon,authenticated;
grant execute on function public.record_review_signal_v1(uuid,uuid,timestamptz,bigint,boolean,text,jsonb) to service_role;

create view sonlokma_private.review_metrics as
 select r.business_id,k.catalog_id as "businessId",r.sentiment,r.topics,r.occurred_at as "occurredAt",
   r.review_id as id,r.revision
 from sonlokma_private.review_signals r
 left join sonlokma_private.package_shop_keys k on k.shop=r.business_id
 where r.permitted;
revoke all on sonlokma_private.review_metrics from public,anon,authenticated,service_role;

-- Eski özetler tekil yorum sayılarını içermez. Kaynaklar üst üste toplanmaz.
alter function public.ai_context_v1(text,integer,uuid[]) set schema sonlokma_private;
revoke all on function sonlokma_private.ai_context_v1(text,integer,uuid[]) from public,anon,authenticated,service_role;
create function public.ai_context_v1(task text, requested_units integer default 1,selected_slots uuid[] default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ctx jsonb; shop uuid; counts jsonb; rows jsonb;
begin
  ctx:=sonlokma_private.ai_context_v1(task,requested_units,selected_slots);
  if task is distinct from 'review-analysis' then return ctx; end if;
  select id into strict shop from public.business_profiles where owner_id=auth.uid()
    and verification_status='approved' and not is_demo;
  if not exists(select from sonlokma_private.review_signals where business_id=shop) then return ctx; end if;
  select jsonb_build_object('positive',count(*) filter(where sentiment='positive'),
    'neutral',count(*) filter(where sentiment='neutral'),'negative',count(*) filter(where sentiment='negative'))
    into counts from sonlokma_private.review_signals where business_id=shop and permitted;
  select coalesce(jsonb_agg(to_jsonb(t) order by topic),'[]') into rows from (
    select e.key topic,count(*) filter(where e.value='positive') positive,
      count(*) filter(where e.value='negative') negative,count(*) filter(where e.value='neutral') neutral
    from sonlokma_private.review_signals r cross join lateral jsonb_each_text(r.topics) e
    where r.business_id=shop and permitted group by e.key
  ) t;
  return jsonb_build_object('role','business','sentiment',counts,'topics',rows);
end $$;
revoke all on function public.ai_context_v1(text,integer,uuid[]) from public,anon,service_role;
grant execute on function public.ai_context_v1(text,integer,uuid[]) to authenticated;
