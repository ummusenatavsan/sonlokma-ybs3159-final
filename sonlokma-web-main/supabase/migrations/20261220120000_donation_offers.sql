-- Liste ve ayırma aynı rozet kontrolünden geçer.
create or replace function public.student_donation_v1(selection uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int;
begin
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   join sonlokma_private.student_rewards r on r.student=s.profile_id
   join sonlokma_private.reward_levels l on l.tier=r.tier and l.badge in ('dayanisma-dostu','sonlokma-elcisi')
   where s.profile_id=actor and not u.is_anonymous and s.verification_status='approved') then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'pickupAt',x.pickup_at) order by x.pickup_at)
     from sonlokma_private.donations x where x.pickup_at>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id) values(allocation,d.id,n,actor);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $$;
revoke all on function public.student_donation_v1(uuid) from public,anon,service_role;
grant execute on function public.student_donation_v1(uuid) to authenticated;

-- Tek satırlık değişiklik sinyali. Sipariş ve öğrenci verileri yayınlanmaz.
create table public.donation_refresh(singleton boolean primary key check(singleton), revision uuid not null);
insert into public.donation_refresh values(true, gen_random_uuid());
alter table public.donation_refresh enable row level security;
revoke all on public.donation_refresh from anon, authenticated, public;
grant select on public.donation_refresh to authenticated;
create policy read_refresh on public.donation_refresh for select to authenticated using (true);
create function sonlokma_private.refresh_donation_offers() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.donation_refresh set revision=gen_random_uuid() where singleton;
 return null;
end $$;
revoke all on function sonlokma_private.refresh_donation_offers() from public, anon, authenticated;
create trigger donation_added after insert on sonlokma_private.donations
 for each statement execute function sonlokma_private.refresh_donation_offers();
create trigger donation_taken after insert on sonlokma_private.donation_claims
 for each statement execute function sonlokma_private.refresh_donation_offers();
create trigger donation_unlocked after insert on sonlokma_private.student_rewards
 for each row when (new.tier in (3,4)) execute function sonlokma_private.refresh_donation_offers();
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime') then
   alter publication supabase_realtime add table public.donation_refresh;
 end if;
end $$;
