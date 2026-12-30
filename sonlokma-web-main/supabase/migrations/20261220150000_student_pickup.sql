-- Bağışın pickup_at alanı stok penceresinin sonudur. Her öğrenci kendi saatini seçer.
alter table sonlokma_private.donation_claims add column pickup_at timestamptz;
update sonlokma_private.donation_claims c set pickup_at=d.pickup_at
 from sonlokma_private.donations d where d.id=c.donation_id;
alter table sonlokma_private.donation_claims alter column pickup_at set not null;

create or replace function public.donation_test_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v sonlokma_private.donor_verifications%rowtype;
 d sonlokma_private.donations%rowtype;
 email_key text:=args->>'email';
 sid uuid:=(args->>'id')::uuid;
 cart jsonb:=args->'cart';
 donor uuid; item record; stamp timestamptz; fresh boolean:=false;
begin
 if op='send' then
   if not sonlokma_private.donor_rate('send:'||(args->>'source'),20) then
      return '{"status":"rate"}'; end if;
   perform pg_advisory_xact_lock(hashtextextended(email_key,461));
   stamp:=clock_timestamp();
   select * into v from sonlokma_private.donor_verifications where email=email_key
     order by sent_at desc limit 1 for update;
   if found and v.sent_at>stamp-interval '60 seconds' then
     return jsonb_build_object('status','wait','seconds',ceil(extract(epoch from v.sent_at+interval '60 seconds'-stamp))); end if;
   if not sonlokma_private.donor_rate('address:'||(args->>'address'),6) then
      return '{"status":"rate"}'; end if;
   update sonlokma_private.donor_verifications set code_mac=null where email=email_key and code_mac is not null;
   insert into sonlokma_private.donor_verifications(id,email,code_mac,cart)
     values(sid,email_key,args->>'mac',cart);
   return '{"status":"sent"}';
 elsif op='mail' then
   update sonlokma_private.donations set mail_status=args->>'status' where id=sid and mail_status='sending';
   return '{"status":"ok"}';
 elsif op='verify' then
   if not sonlokma_private.donor_rate('attempt:'||(args->>'source'),60) then return '{"status":"rate"}'; end if;
 elsif op not in ('check','complete') then return '{"status":"invalid"}';
 end if;
 select * into v from sonlokma_private.donor_verifications where id=sid for update;
 stamp:=clock_timestamp();
 if not found then return '{"status":"invalid"}'; end if;
 if op='verify' then
   if v.attempts>=5 then return '{"status":"locked"}'; end if;
   if v.code_mac is null then return '{"status":"used"}'; end if;
   if stamp>=v.sent_at+interval '5 minutes' then return '{"status":"expired"}'; end if;
   if v.code_mac is distinct from (args->>'mac') then
     update sonlokma_private.donor_verifications set attempts=attempts+1 where id=sid;
     return jsonb_build_object('status',case when v.attempts=4 then 'locked' else 'wrong' end);
   end if;
   insert into sonlokma_private.donors(email) values(v.email)
     on conflict(email) do update set email=excluded.email returning id into donor;
   update sonlokma_private.donor_verifications set donor_id=donor,code_mac=null,
     verified_at=stamp,grant_mac=args->>'grant' where id=sid;
   return '{"status":"verified"}';
 end if;
 if v.verified_at is null or v.grant_mac is distinct from (args->>'grant')
    or v.cart is distinct from cart or stamp>=v.verified_at+interval '20 minutes' then
    return '{"status":"invalid"}'; end if;
 select * into d from sonlokma_private.donations where verification_id=sid;
 if not found then
   select i.id,p.business_id,p.id as pid,p.unit_price_kurus,i.pickup_ends_at into item
     from sonlokma_private.donation_test_slots s join public.inventory i on i.id=s.inventory_id
     join public.products p on p.id=i.product_id
     join sonlokma_private.package_shop_keys k on k.shop=p.business_id
     where s.catalog_product=cart->>'productId' and k.catalog_id=cart->>'businessId'
       and p.unit_price_kurus=(cart->>'price')::integer and p.is_published
       and sonlokma_private.is_approved_business(p.business_id)
       and date_trunc('minute',i.pickup_ends_at)>stamp
       and date_trunc('minute',i.pickup_ends_at)>=i.pickup_starts_at
       and i.stock_total-i.stock_reserved>=(cart->>'quantity')::int
     order by i.pickup_starts_at,i.id limit 1 for update of i,p;
   if not found then return '{"status":"unavailable"}'; end if;
   if op='check' then return '{"status":"ready"}'; end if;
   update public.inventory set stock_reserved=stock_reserved+(cart->>'quantity')::int
     where id=item.id and stock_total-stock_reserved>=(cart->>'quantity')::int;
   if not found then return '{"status":"unavailable"}'; end if;
   insert into sonlokma_private.donations(verification_id,donor_id,product_id,business_id,inventory_id,
     catalog_product,catalog_shop,quantity,unit_price_kurus,pickup_at)
     values(sid,v.donor_id,item.pid,item.business_id,item.id,cart->>'productId',cart->>'businessId',
       (cart->>'quantity')::int,item.unit_price_kurus,item.pickup_ends_at) returning * into d;
   fresh:=true;
 end if;
 return jsonb_build_object('status','completed','id',d.id,'number',d.number,'totalKurus',d.total_kurus,
    'mailStatus',d.mail_status,'recipient',case when fresh then v.email end);
end $$;
revoke all on function public.donation_test_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.donation_test_v1(text,jsonb) to service_role;

create or replace function sonlokma_private.record_claim_order() returns trigger language plpgsql set search_path='' as $$
begin
  insert into sonlokma_private.student_orders(id,claim_id,student_id,business_id,product_id,inventory_id,
    catalog_product,catalog_shop,package_name,shop_name,quantity,unit_price_kurus,booked_at,pickup_at)
  select new.id,new.id,new.student_id,d.business_id,d.product_id,d.inventory_id,d.catalog_product,
    d.catalog_shop,p.name,b.name,1,0,new.claimed_at,new.pickup_at
  from sonlokma_private.donations d join public.products p on p.id=d.product_id
    join public.business_profiles b on b.id=d.business_id where d.id=new.donation_id;
  return new;
end $$;

-- Liste ve ayırma aynı rozet kontrolünden geçer.
drop function public.student_donation_v1(uuid);
create function public.student_donation_v1(selection uuid default null, pickup timestamptz default null) returns jsonb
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
     'id',x.id,'productId',x.catalog_product,'startsAt',i.pickup_starts_at,'endsAt',least(i.pickup_ends_at,x.pickup_at)) order by x.pickup_at)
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
end $$;
revoke all on function public.student_donation_v1(uuid,timestamptz) from public,anon,service_role;
grant execute on function public.student_donation_v1(uuid,timestamptz) to authenticated;
