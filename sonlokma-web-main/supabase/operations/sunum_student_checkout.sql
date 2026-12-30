-- Yalnız SonLokma-Sunum (noadlfacwtrboclbwtil). Dev migration zincirine eklenmez.
begin;
do $patch$
declare
  target regprocedure;
  original text;
  updated text;
  item record;
begin
  if to_regprocedure('sonlokma_private.presentation_orders(uuid)') is null then
    raise exception 'Sunum ortamı bulunamadı';
  end if;
  for item in select * from (values
    ('sonlokma_private.student_checkout_v1(text,text,integer,integer,timestamptz,uuid)','c92f32f135a26ffcff011708f870ae15'),
    ('sonlokma_private.presentation_orders(uuid)','9be8e5491118cbd78e702a9586c490d7')
  ) as definitions(signature, fingerprint) loop
    target := item.signature::regprocedure;
    original := pg_get_functiondef(target);
    if md5(original) <> item.fingerprint then
      raise exception 'Beklenmeyen fonksiyon sürümü: %', target;
    end if;
    updated := replace(original, 'and s.verification_status=''approved''', '');
    if updated = original then raise exception 'Öğrenci koşulu bulunamadı'; end if;
    execute updated;
  end loop;
end
$patch$;
commit;
