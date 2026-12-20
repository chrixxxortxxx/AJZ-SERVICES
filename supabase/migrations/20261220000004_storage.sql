-- Storage buckets and access rules.
-- Public buckets: site content that anyone may see.
-- Private buckets: customer files. Paths always start with the customer's user id:
--   <customer_id>/<quotation_id or 'general'>/<random>-<file name>
-- so a customer can reach only their own folder; staff can reach all.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('gallery-images', 'gallery-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('article-images', 'article-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('site-assets',    'site-assets',    true, 5242880,  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('quotation-attachments', 'quotation-attachments', false, 52428800, null),
  ('message-attachments',   'message-attachments',   false, 20971520, null),
  ('proofs',                'proofs',                false, 52428800, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('payment-receipts',      'payment-receipts',      false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('review-photos',         'review-photos',         false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
-- quotation-attachments and message-attachments accept design files (.cdr, .ai, .psd …) whose
-- browsers report inconsistent MIME types, so their type check happens in the app and the size
-- limit is enforced here.

-- Public content buckets: anyone reads, staff writes
create policy "public buckets: read" on storage.objects for select to anon, authenticated
  using (bucket_id in ('product-images', 'gallery-images', 'article-images', 'site-assets'));
create policy "public buckets: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images', 'gallery-images', 'article-images') and public.is_staff()
           or bucket_id = 'site-assets' and public.is_admin());
create policy "public buckets: staff update" on storage.objects for update to authenticated
  using (bucket_id in ('product-images', 'gallery-images', 'article-images') and public.is_staff()
      or bucket_id = 'site-assets' and public.is_admin());
create policy "public buckets: staff delete" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images', 'gallery-images', 'article-images') and public.is_staff()
      or bucket_id = 'site-assets' and public.is_admin());

-- Customer files: owner folder or staff
create policy "customer files: read own or staff" on storage.objects for select to authenticated
  using (bucket_id in ('quotation-attachments', 'message-attachments', 'proofs', 'payment-receipts', 'review-photos')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

create policy "customer files: customer uploads to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('quotation-attachments', 'message-attachments', 'payment-receipts', 'review-photos')
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy "customer files: staff uploads" on storage.objects for insert to authenticated
  with check (bucket_id in ('quotation-attachments', 'message-attachments', 'proofs') and public.is_staff());

create policy "customer files: staff deletes" on storage.objects for delete to authenticated
  using (bucket_id in ('quotation-attachments', 'message-attachments', 'proofs', 'payment-receipts', 'review-photos') and public.is_staff());

-- Approved review photos may be shown on the public site (via signed URL)
create policy "review photos: public when approved" on storage.objects for select to anon
  using (bucket_id = 'review-photos'
         and exists (select 1 from public.reviews r where r.photo_path = name and r.status = 'approved'));
