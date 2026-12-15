-- إصلاح رفع صور المحلات والمنتجات في إنجاز
-- شغّل هذا الملف مرة واحدة من Supabase SQL Editor بحساب مالك المشروع.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('barq-media', 'barq-media', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "ENJAZ admin upload barq-media" on storage.objects;
create policy "ENJAZ admin upload barq-media"
on storage.objects for insert to authenticated
with check (bucket_id = 'barq-media' and public.w_is_admin());

-- قراءة الصور تتم عبر Public URL؛ لا نفتح صلاحية عرض/قائمة الملفات على مستوى Storage.
