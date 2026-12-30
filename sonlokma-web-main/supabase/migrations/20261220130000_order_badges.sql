-- Bir siparişteki paket adedi tek sefer sayılır. Kazanılmış haklar korunur.
create or replace function sonlokma_private.award_levels(who uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(who::text,470));
 with orders as (
   select booked_at,sum(quantity) over(order by booked_at,id) packages
   from sonlokma_private.student_orders where student_id=who and canceled_at is null
 ), awards as (
   insert into sonlokma_private.student_rewards(student,tier,earned_at)
   select who,l.tier,case when l.minimum=0 then s.created_at else d.stamp end
   from public.student_profiles s cross join sonlokma_private.reward_levels l
   left join lateral (select min(booked_at) stamp from orders where packages>=l.minimum) d on true
   where s.profile_id=who and (l.minimum=0 or d.stamp is not null)
   on conflict do nothing returning tier
 )
 insert into public.notifications(recipient_id,event_type,event_key,title)
 select who,'badge_earned','badge_'||l.badge,l.title||' rozetini kazandın! %'||l.percent||' indirim kuponun Kuponlarım bölümünde.'
 from awards join sonlokma_private.reward_levels l using(tier)
 on conflict do nothing;
end $$;

drop trigger delivery_rewards on sonlokma_private.student_orders;
create trigger order_rewards after insert on sonlokma_private.student_orders
 for each row when (new.canceled_at is null) execute function sonlokma_private.refresh_rewards();

-- Önceden kaydedilmiş ve henüz teslim alınmamış siparişleri de dahil et.
do $$ declare s uuid; begin
 for s in select distinct student_id from sonlokma_private.student_orders
   where delivered_at is null and canceled_at is null
 loop perform sonlokma_private.award_levels(s); end loop;
end $$;
