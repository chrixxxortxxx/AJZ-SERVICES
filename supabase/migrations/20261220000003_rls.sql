-- Row Level Security: every table is locked down; access is granted per role below.
-- customer  = signed-in customer (own rows only)
-- staff     = admin or office staff (is_staff)
-- admin     = owner (is_admin): prices, payments, settings, team
-- installer = sees jobs and installations assigned to them

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'notification_preferences', 'product_categories', 'products', 'product_images',
    'quotations', 'quotation_attachments', 'quotation_history', 'proofs', 'proof_comments',
    'messages', 'message_attachments', 'notifications', 'payments', 'reviews', 'installations',
    'materials', 'activity_log', 'gallery_projects', 'gallery_images', 'article_categories', 'articles',
    'website_settings', 'contact_messages'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles -------------------------------------------------------------------
create policy "profiles: read own or team reads all" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_team());
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin updates any" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- notification preferences ---------------------------------------------------
create policy "prefs: own" on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- catalog (public read of active items) ---------------------------------------
create policy "categories: public read" on public.product_categories for select to anon, authenticated using (true);
create policy "categories: staff write" on public.product_categories for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "products: public read active" on public.products for select to anon, authenticated
  using (is_active or public.is_staff());
create policy "products: staff insert" on public.products for insert to authenticated with check (public.is_staff());
create policy "products: staff update" on public.products for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "products: admin delete" on public.products for delete to authenticated using (public.is_admin());

create policy "product images: public read" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.is_active or public.is_staff())));
create policy "product images: staff write" on public.product_images for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- quotations -----------------------------------------------------------------
create policy "quotations: customer reads own" on public.quotations for select to authenticated
  using (customer_id = auth.uid());
create policy "quotations: team reads" on public.quotations for select to authenticated
  using (public.is_staff() or (public.current_user_role() = 'installer' and assigned_to = auth.uid()));
create policy "quotations: customer creates own" on public.quotations for insert to authenticated
  with check (customer_id = auth.uid() or public.is_staff());
create policy "quotations: customer decides own" on public.quotations for update to authenticated
  using (customer_id = auth.uid()) with check (customer_id = auth.uid());   -- column/transition rules: guard_quotation_update
create policy "quotations: staff update" on public.quotations for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "quotations: admin delete" on public.quotations for delete to authenticated using (public.is_admin());

-- Only the owner sets prices: staff may not change quoted_amount / breakdown
create or replace function public.guard_quote_price()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and public.is_staff() and not public.is_admin()
     and (new.quoted_amount is distinct from old.quoted_amount or new.quote_breakdown is distinct from old.quote_breakdown) then
    raise exception 'Only the owner can set quotation prices';
  end if;
  return new;
end $$;
create trigger quotations_price_guard before update on public.quotations
  for each row execute function public.guard_quote_price();

create policy "attachments: read own or staff" on public.quotation_attachments for select to authenticated
  using (public.owns_quotation(quotation_id) or public.is_staff());
create policy "attachments: add to own or staff" on public.quotation_attachments for insert to authenticated
  with check (public.owns_quotation(quotation_id) or public.is_staff());
create policy "attachments: staff delete" on public.quotation_attachments for delete to authenticated using (public.is_staff());

create policy "history: read own or staff" on public.quotation_history for select to authenticated
  using (public.owns_quotation(quotation_id) or public.is_staff());
-- history rows are written only by the trigger (security definer); no insert/update/delete policies

create policy "proofs: read own or team" on public.proofs for select to authenticated
  using (public.owns_quotation(quotation_id) or public.is_staff());
create policy "proofs: staff upload" on public.proofs for insert to authenticated with check (public.is_staff());
create policy "proofs: customer decides own" on public.proofs for update to authenticated
  using (public.owns_quotation(quotation_id)) with check (public.owns_quotation(quotation_id));
create policy "proofs: staff update" on public.proofs for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "proofs: staff delete" on public.proofs for delete to authenticated using (public.is_staff());

create policy "proof comments: read" on public.proof_comments for select to authenticated
  using (exists (select 1 from public.proofs p where p.id = proof_id and (public.owns_quotation(p.quotation_id) or public.is_staff())));
create policy "proof comments: write" on public.proof_comments for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from public.proofs p where p.id = proof_id and (public.owns_quotation(p.quotation_id) or public.is_staff())));

-- messages -------------------------------------------------------------------
create policy "messages: read own thread or staff" on public.messages for select to authenticated
  using (customer_id = auth.uid() or public.is_staff());
create policy "messages: customer writes own thread" on public.messages for insert to authenticated
  with check ((customer_id = auth.uid() and sender_id = auth.uid()) or (public.is_staff() and sender_id = auth.uid()));
create policy "messages: mark read" on public.messages for update to authenticated
  using (customer_id = auth.uid() or public.is_staff()) with check (customer_id = auth.uid() or public.is_staff());

create policy "message attachments: read" on public.message_attachments for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and (m.customer_id = auth.uid() or public.is_staff())));
create policy "message attachments: add to own message" on public.message_attachments for insert to authenticated
  with check (exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid()));

-- notifications --------------------------------------------------------------
create policy "notifications: read own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: delete own" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- payments -------------------------------------------------------------------
create policy "payments: read own or staff" on public.payments for select to authenticated
  using (customer_id = auth.uid() or public.is_staff());
create policy "payments: customer submits for own quotation" on public.payments for insert to authenticated
  with check (public.owns_quotation(quotation_id) or public.is_admin());
create policy "payments: admin verifies" on public.payments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reviews --------------------------------------------------------------------
create policy "reviews: public reads approved" on public.reviews for select to anon, authenticated
  using (status = 'approved' or customer_id = auth.uid() or public.is_staff());
create policy "reviews: customer writes for own completed order" on public.reviews for insert to authenticated
  with check (customer_id = auth.uid());
create policy "reviews: staff moderates" on public.reviews for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "reviews: admin deletes" on public.reviews for delete to authenticated using (public.is_admin());

-- installations --------------------------------------------------------------
create policy "installations: read" on public.installations for select to authenticated
  using (public.is_staff() or installer_id = auth.uid() or public.owns_quotation(quotation_id));
create policy "installations: staff write" on public.installations for insert to authenticated with check (public.is_staff());
create policy "installations: staff or installer update" on public.installations for update to authenticated
  using (public.is_staff() or installer_id = auth.uid()) with check (public.is_staff() or installer_id = auth.uid());
create policy "installations: staff delete" on public.installations for delete to authenticated using (public.is_staff());

-- materials ------------------------------------------------------------------
create policy "materials: team reads" on public.materials for select to authenticated using (public.is_team());
create policy "materials: staff writes" on public.materials for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- activity log (append-only via triggers; admin reads) ------------------------
create policy "activity: admin reads" on public.activity_log for select to authenticated using (public.is_admin());

-- gallery --------------------------------------------------------------------
create policy "gallery: public reads published" on public.gallery_projects for select to anon, authenticated
  using (is_published or public.is_staff());
create policy "gallery: staff writes" on public.gallery_projects for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "gallery images: public reads published" on public.gallery_images for select to anon, authenticated
  using (exists (select 1 from public.gallery_projects g where g.id = project_id and (g.is_published or public.is_staff())));
create policy "gallery images: staff writes" on public.gallery_images for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- articles -------------------------------------------------------------------
create policy "article categories: public read" on public.article_categories for select to anon, authenticated using (true);
create policy "article categories: staff writes" on public.article_categories for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "articles: public reads published" on public.articles for select to anon, authenticated
  using ((status = 'published' and published_at <= now()) or public.is_staff());
create policy "articles: staff writes" on public.articles for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- settings -------------------------------------------------------------------
create policy "settings: public read" on public.website_settings for select to anon, authenticated using (true);
create policy "settings: admin writes" on public.website_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- contact form ---------------------------------------------------------------
create policy "contact: anyone can send" on public.contact_messages for insert to anon, authenticated with check (true);
create policy "contact: staff reads" on public.contact_messages for select to authenticated using (public.is_staff());
create policy "contact: staff updates" on public.contact_messages for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Table privileges (RLS still applies). anon only gets what public pages need.
grant usage on schema public to anon, authenticated;
grant select on public.product_categories, public.products, public.product_images, public.gallery_projects, public.gallery_images,
  public.article_categories, public.articles, public.website_settings, public.reviews to anon;
grant insert on public.contact_messages to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Realtime: live chat and notifications (RLS is enforced for realtime too)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.notifications;
  end if;
end $$;
