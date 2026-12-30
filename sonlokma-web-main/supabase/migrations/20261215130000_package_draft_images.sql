insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('package-draft-images','package-draft-images',false,5242880,
  array['image/jpeg','image/png','image/webp']);

create policy package_draft_images_owner_boundary on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'package-draft-images' or split_part(name,'/',1)=auth.uid()::text)
with check (
  bucket_id <> 'package-draft-images' or (
    split_part(name,'/',1)=auth.uid()::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
    and exists (select 1 from public.business_profiles b
      where b.owner_id=auth.uid() and not b.is_demo and b.verification_status='approved')
  )
);

create policy package_draft_images_insert on storage.objects
for insert to authenticated
with check (bucket_id='package-draft-images');

create policy package_draft_images_read on storage.objects
for select to authenticated
using (bucket_id='package-draft-images' and split_part(name,'/',1)=auth.uid()::text);

create policy package_draft_images_delete on storage.objects
for delete to authenticated
using (bucket_id='package-draft-images' and split_part(name,'/',1)=auth.uid()::text);
