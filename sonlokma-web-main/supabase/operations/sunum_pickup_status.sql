-- SonLokma-Sunum. Önkoşul: sunum_student_checkout.sql. Dev migration zincirine eklenmez.
begin;
do $$ begin
  if to_regprocedure('sonlokma_private.presentation_orders(uuid)') is null
    or to_regprocedure('sonlokma_private.presentation_past(uuid)') is null then
    raise exception 'sunum_required';
  end if;
end $$;

-- Zaman damgaları mutlak anları saklar. Saat dilimi yalnızca gösterimi etkiler.
create or replace function sonlokma_private.presentation_orders(selection uuid default null)
returns jsonb language sql stable security definer set search_path='' set timezone='Europe/Istanbul' as $$
 -- Zamanlanmış görev henüz çalışmamış olsa bile iki panel aynı teslim anını görür.
 with visible_orders as (
   select r.*,case when r.is_demo and r.canceled_at is null and r.pickup_at<=statement_timestamp()
     then coalesce(r.delivered_at,r.pickup_at) else r.delivered_at end as effective_delivery
   from sonlokma_private.student_orders r
 )
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',o.id,'number',o.number,'productId',o.catalog_product,'catalogBusinessId',o.catalog_shop,
   'studentView',o.student_id=auth.uid(),
   'businessId',o.business_id,'business',o.shop_name,'packageName',o.package_name,
   'type',case when o.claim_id is null then 'paket-ayirt' else 'askida-paket' end,
   'quantity',o.quantity,'totalKurus',o.net_kurus,'originalTotalKurus',o.total_kurus,
   'couponDiscountKurus',o.discount_kurus,'orderedAt',o.booked_at,'pickupAt',o.pickup_at,
   'deliveredAt',o.effective_delivery,'serverTime',statement_timestamp(),
   'status',case when o.canceled_at is not null then 'cancelled'
                 when o.effective_delivery is not null then 'picked_up'
                 when o.pickup_at <= statement_timestamp() then 'ready'
                 else 'awaiting_pickup' end
 ) || case when o.student_id=auth.uid() and o.effective_delivery is null and o.canceled_at is null
      then jsonb_build_object('pickupCode',o.pickup_code) else '{}'::jsonb end
      order by o.booked_at desc,o.id),'[]'::jsonb)
 from visible_orders o join public.business_profiles b on b.id=o.business_id
 join auth.users u on u.id=auth.uid() and not u.is_anonymous
 where (selection is null or o.id=selection) and
 ((o.student_id=auth.uid() and exists(select from public.student_profiles s where s.profile_id=o.student_id))
  or (b.owner_id=auth.uid() and b.verification_status='approved' and not b.is_demo))
$$;
revoke all on function sonlokma_private.presentation_orders(uuid) from public,anon,authenticated,service_role;

-- Yalnızca Sunum siparişleri. Daha önce teslim edilen ve iptal edilen kayıtları koru.
alter table sonlokma_private.student_orders
  add column pickup_simulated boolean not null default false;
create index student_orders_simulation_due on sonlokma_private.student_orders(pickup_at)
  where is_demo and delivered_at is null and canceled_at is null;

-- Satır kilidi alındıktan sonra normal ve otomatik teslimat aynı işlemi kullanır.
create function sonlokma_private.finish_pickup(booking uuid,stamp timestamptz,simulated boolean)
returns void language plpgsql security definer set search_path='' as $$
declare claim uuid;
begin
  update sonlokma_private.student_orders set delivered_at=stamp,pickup_simulated=simulated
    where id=booking and pickup_at<=stamp and canceled_at is null and delivered_at is null
    and (not simulated or is_demo) returning claim_id into claim;
  if not found then raise exception 'pickup_state'; end if;
  if claim is not null then
    update sonlokma_private.donation_claims set delivered_at=stamp,status='delivered'
      where id=claim and status='reserved';
    if not found then raise exception 'claim_state'; end if;
  end if;
end $$;

create or replace function public.deliver_order_v1(selection uuid, entered_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o sonlokma_private.student_orders%rowtype; stamp timestamptz;
begin
  select r.* into o from sonlokma_private.student_orders r
  join public.business_profiles b on b.id=r.business_id join auth.users u on u.id=b.owner_id
  where r.id=selection and b.owner_id=auth.uid() and not u.is_anonymous
    and b.verification_status='approved' and not b.is_demo for update of r for share of b;
  if not found then return '{"status":"restricted"}'; end if;
  if o.canceled_at is not null then return '{"status":"cancelled"}'; end if;
  if o.delivered_at is not null then return '{"status":"used"}'; end if;
  stamp:=clock_timestamp();
  if stamp<o.pickup_at then return '{"status":"early"}'; end if;
  if o.is_demo then
    perform sonlokma_private.finish_pickup(o.id,o.pickup_at,true);
    return '{"status":"picked_up"}';
  end if;
  if o.retry_at>stamp then return '{"status":"limited"}'; end if;
  if entered_code is distinct from o.pickup_code then
    update sonlokma_private.student_orders set failed=(failed+1)%5,
      retry_at=case when failed=4 then stamp+interval '5 minutes' end where id=o.id;
    return jsonb_build_object('status',case when o.failed=4 then 'limited' else 'wrong' end);
  end if;
  perform sonlokma_private.finish_pickup(o.id,stamp,false);
  return '{"status":"picked_up"}';
end $$;
revoke all on function public.deliver_order_v1(uuid,text) from public,anon,service_role;
grant execute on function public.deliver_order_v1(uuid,text) to authenticated;

create function sonlokma_private.run_pickup_simulation() returns void
language plpgsql security definer set search_path='' set timezone='Europe/Istanbul' as $$
declare due record;
begin
  for due in select id,pickup_at from sonlokma_private.student_orders
    where is_demo and delivered_at is null and canceled_at is null
    and pickup_at<=clock_timestamp() order by pickup_at,id for update skip locked
  loop
    perform sonlokma_private.finish_pickup(due.id,due.pickup_at,true);
  end loop;
end $$;
revoke all on function sonlokma_private.finish_pickup(uuid,timestamptz,boolean),
 sonlokma_private.run_pickup_simulation() from public,anon,authenticated,service_role;
-- Teslim zamanları dakika hassasiyetinde seçilir. Kaçırılan işler sonraki turda işlenir.
select sonlokma_private.run_pickup_simulation();
select cron.schedule('sunum-pickup-simulation','* * * * *','select sonlokma_private.run_pickup_simulation()');
commit;
