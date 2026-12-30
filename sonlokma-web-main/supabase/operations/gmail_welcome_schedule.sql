-- Ayrı dağıtım adımı. Gmail işçisi ve Vault yapılandırıldıktan sonra çalıştırılır.
-- Zamanlama erişim anahtarını komut metnine veya günlüklere yazmaz.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets
                 where name='sonlokma_email_worker_secret' and length(decrypted_secret)>=32)
    then raise exception 'worker_secret_missing'; end if;
  if to_regprocedure('public.claim_gmail_welcome(uuid)') is null
    then raise exception 'welcome_migration_missing'; end if;
  perform cron.schedule('sonlokma-gmail-welcome', '* * * * *', $task$
    select net.http_post(
      url := 'https://mccgilmqawkjczqntjui.supabase.co/functions/v1/send-notification',
      headers := jsonb_build_object('Content-Type','application/json',
        'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets
          where name='sonlokma_email_worker_secret')),
      body := '{}'::jsonb, timeout_milliseconds := 60000
    )
    where exists (select 1 from public.email_events where gmail_welcome
      and ((status='pending' and next_retry_at <= now()) or
           (status='processing' and lease_until <= now())));
  $task$);
end;
$$;
