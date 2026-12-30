-- Yalnızca SonLokma-Sunum. 20261220120000, 130000 ve 140000 sonrasında uygulanır.
begin;
do $$ begin
 if to_regprocedure('sonlokma_private.presentation_orders(uuid)') is null
   or to_regprocedure('sonlokma_private.presentation_past(uuid)') is null then
   raise exception 'sunum_required';
 end if;
end $$;

-- Gönüllü ve normal siparişler aynı stok satırını kullanır.
insert into sonlokma_private.donation_test_slots(inventory_id,catalog_product)
 select i.id,k.catalog_id from public.inventory i
 join sonlokma_private.package_product_keys k on k.product=i.product_id
 join public.products p on p.id=i.product_id
 where not p.is_demo and p.is_published and i.pickup_ends_at>now()
   and sonlokma_private.is_approved_business(p.business_id)
 on conflict(inventory_id) do nothing;

-- Sunum'da belge isteğe bağlıdır. Normal siparişteki öğrenci üyeliği ve
-- kazanılmış rozet zorunluluğu hem listelemede hem ayırmada korunur.
do $patch$
declare body text;
begin
 body:=pg_get_functiondef('public.student_donation_v1(uuid,timestamptz)'::regprocedure);
 if position('sonlokma_private.student_rewards' in body)=0 then raise exception 'badge_check_required'; end if;
 execute replace(body,'and s.verification_status=''approved''','and u.email_confirmed_at is not null');
end $patch$;
commit;
