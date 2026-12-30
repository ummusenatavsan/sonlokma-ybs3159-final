insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-verification-documents', 'student-verification-documents', false, 5000000, array['application/pdf']);

-- Belge akışı doğrulanan sunucu servisi devreye girene kadar istemcilere kapalıdır.
-- Kısıtlayıcı politika, başka bir genel Storage politikası eklense bile bu kovayı korur.
create policy sonlokma_student_documents_server_only on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'student-verification-documents')
with check (bucket_id <> 'student-verification-documents');
