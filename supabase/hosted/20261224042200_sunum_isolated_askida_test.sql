begin;

-- Apply only after approval. An isolated contribution and its marker must be created in one transaction.
-- The existing donation RPC remains the only allocation path.
do $guard$
begin
  if (select replace(prosrc,chr(13),'') from pg_proc
      where oid=to_regprocedure('public.student_donation_v1(uuid,timestamp with time zone)'))
    is distinct from $current$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int;
begin
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   join sonlokma_private.student_rewards r on r.student=s.profile_id
   join sonlokma_private.reward_levels l on l.tier=r.tier and l.badge in ('dayanisma-dostu','sonlokma-elcisi')
   where s.profile_id=actor and s.verification_status='approved'
     and not u.is_anonymous and u.email_confirmed_at is not null) then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'priceKurus',0,'startsAt',i.pickup_starts_at,'endsAt',least(i.pickup_ends_at,x.pickup_at)) order by x.pickup_at)
     from sonlokma_private.donations x join public.inventory i on i.id=x.inventory_id
      where date_trunc('minute',least(i.pickup_ends_at,x.pickup_at))>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 if pickup is null or pickup<>date_trunc('minute',pickup) or pickup<=clock_timestamp()
    or pickup>d.pickup_at or not exists(select from public.inventory i where i.id=d.inventory_id
      and pickup between i.pickup_starts_at and i.pickup_ends_at)
   then return '{"status":"pickup"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id,pickup_at) values(allocation,d.id,n,actor,pickup);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $current$ then
    raise exception 'Student donation RPC differs from 042000';
  end if;
end $guard$;

create table sonlokma_private.sunum_isolated_donation (
  singleton boolean primary key default true check(singleton),
  donation_id uuid not null unique references sonlokma_private.donations(id)
);
alter table sonlokma_private.sunum_isolated_donation enable row level security;
revoke all on sonlokma_private.sunum_isolated_donation from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.student_donation_v1(selection uuid DEFAULT NULL::uuid, pickup timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int; test_only boolean;
begin
 select exists(select 1 from sonlokma_private.donation_test_students t join auth.users u on u.id=t.student_id
   where t.student_id=actor and lower(u.email) in ('ogrenci-01@sonlokma-sunum.invalid','ogrenci-02@sonlokma-sunum.invalid'))
   into test_only;
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   where s.profile_id=actor and s.verification_status='approved'
     and not u.is_anonymous and u.email_confirmed_at is not null
     and (test_only or exists(select 1 from sonlokma_private.student_rewards r
       join sonlokma_private.reward_levels l on l.tier=r.tier
       where r.student=actor and l.badge in ('dayanisma-dostu','sonlokma-elcisi')))) then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'priceKurus',0,'startsAt',i.pickup_starts_at,'endsAt',least(i.pickup_ends_at,x.pickup_at)) order by x.pickup_at)
     from sonlokma_private.donations x join public.inventory i on i.id=x.inventory_id
      where date_trunc('minute',least(i.pickup_ends_at,x.pickup_at))>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and (exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=x.id))=test_only
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection
   and (exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=selection))=test_only
   for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 if pickup is null or pickup<>date_trunc('minute',pickup) or pickup<=clock_timestamp()
    or pickup>d.pickup_at or not exists(select from public.inventory i where i.id=d.inventory_id
      and pickup between i.pickup_starts_at and i.pickup_ends_at)
   then return '{"status":"pickup"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id,pickup_at) values(allocation,d.id,n,actor,pickup);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $$;

commit;
