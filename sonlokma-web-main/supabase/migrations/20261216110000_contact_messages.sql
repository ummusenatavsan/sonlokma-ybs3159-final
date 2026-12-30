-- Yalnızca hız sınırlaması için HMAC değerleri. Form içeriği saklanmaz.
create table sonlokma_private.contact_attempts (
  fingerprint text primary key,
  mailbox text not null,
  source_key text not null,
  attempted_at timestamptz not null default clock_timestamp()
);
alter table sonlokma_private.contact_attempts enable row level security;
revoke all on sonlokma_private.contact_attempts from public, anon, authenticated;

create function public.reserve_contact_message(p_message text, p_mailbox text, p_source text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz;
begin
  if not coalesce(p_message ~ '^[a-f0-9]{64}$' and p_mailbox ~ '^[a-f0-9]{64}$'
    and p_source ~ '^[a-f0-9]{64}$', false) then return 'invalid'; end if;
  -- Kontrol ve kayıt aynı işlemde. SMTP çağrısı kilidin dışında kalır.
  perform pg_advisory_xact_lock(hashtextextended('sonlokma:contact', 0));
  cutoff := clock_timestamp() - interval '10 minutes';
  delete from sonlokma_private.contact_attempts where attempted_at <= cutoff;
  if exists (select from sonlokma_private.contact_attempts where fingerprint = p_message)
    then return 'duplicate'; end if;
  if (select count(*) >= 40 or count(*) filter (where mailbox = p_mailbox) >= 3
      or count(*) filter (where source_key = p_source) >= 8
      from sonlokma_private.contact_attempts) then return 'limited'; end if;
  insert into sonlokma_private.contact_attempts(fingerprint, mailbox, source_key)
    values (p_message, p_mailbox, p_source);
  return 'reserved';
end;
$$;
revoke all on function public.reserve_contact_message(text,text,text) from public, anon, authenticated;
grant execute on function public.reserve_contact_message(text,text,text) to service_role;
