-- Helper functions, reference numbers, guards, history, notifications, activity log

-- ---------------------------------------------------------------------------
-- Role helpers (security definer so they can read profiles under RLS)
-- ---------------------------------------------------------------------------
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- staff = admin or office staff (can manage quotations, messages, content except prices/settings)
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'staff') from public.profiles where id = auth.uid()), false)
$$;

-- team = anyone working for AJZ (admin, staff, installer)
create or replace function public.is_team()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'staff', 'installer') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.owns_quotation(q uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.quotations where id = q and customer_id = auth.uid())
$$;

revoke all on function public.current_user_role(), public.is_admin(), public.is_staff(), public.is_team(), public.owns_quotation(uuid) from public;
grant execute on function public.current_user_role(), public.is_admin(), public.is_staff(), public.is_team(), public.owns_quotation(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'products', 'quotations', 'payments', 'gallery_projects', 'articles', 'website_settings', 'materials'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Activity log (append-only, written by triggers)
-- ---------------------------------------------------------------------------
create or replace function public.log_activity(p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.activity_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
end $$;
revoke all on function public.log_activity(text, text, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create or replace function public.notify_user(p_user uuid, p_event text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  insert into public.notifications (user_id, event, title, body, link) values (p_user, p_event, p_title, p_body, p_link);
end $$;

create or replace function public.notify_staff(p_event text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, event, title, body, link)
  select id, p_event, p_title, p_body, p_link from public.profiles
  where role in ('admin', 'staff') and id is distinct from auth.uid();
end $$;
revoke all on function public.notify_user(uuid, text, text, text, text), public.notify_staff(text, text, text, text) from public, anon, authenticated;

create or replace function public.status_label(s text)
returns text language sql immutable as $$
  select case s
    when 'pending_review' then 'Pending Review' when 'under_review' then 'Under Review'
    when 'awaiting_customer_info' then 'Awaiting Customer Information' when 'quotation_prepared' then 'Quotation Prepared'
    when 'awaiting_customer_approval' then 'Awaiting Customer Approval' when 'approved' then 'Approved'
    when 'in_production' then 'In Production' when 'ready_for_pickup' then 'Ready for Pickup'
    when 'for_installation' then 'For Installation' when 'completed' then 'Completed'
    when 'rejected' then 'Rejected' when 'cancelled' then 'Cancelled' else s end
$$;

-- ---------------------------------------------------------------------------
-- New auth user → profile (always role customer) + default notification preferences
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    new.email,
    left(nullif(new.raw_user_meta_data ->> 'phone', ''), 30)
  );
  insert into public.notification_preferences (user_id, event, email, sms)
  select new.id, e, true, false
  from unnest(array['quotation_ready', 'quotation_status', 'proof_uploaded', 'payment_update', 'order_ready', 'new_message']) as e;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.sync_profile_email();

-- Only an admin can change role or email on a profile
create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;           -- service role / SQL editor
  if not public.is_admin() then
    if new.role is distinct from old.role then raise exception 'Only an administrator can change roles'; end if;
    new.email := old.email;
  elsif new.role is distinct from old.role then
    if old.id = auth.uid() and new.role <> 'admin' then raise exception 'You cannot remove your own admin role'; end if;
    perform public.log_activity('changed role to ' || new.role, 'profile', new.id::text, jsonb_build_object('from', old.role, 'to', new.role, 'name', new.full_name));
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

-- ---------------------------------------------------------------------------
-- Quotations: reference number, rate limit, customer snapshot, guard, history, notifications
-- ---------------------------------------------------------------------------
create or replace function public.quotation_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  if auth.uid() is not null and not public.is_staff() then
    new.customer_id := auth.uid();
    new.status := 'pending_review';
    new.quoted_amount := null; new.admin_response := null; new.quote_breakdown := '[]'::jsonb;
    new.expected_completion := null; new.valid_until := null; new.assigned_to := null;
    select count(*) into recent from public.quotations where customer_id = auth.uid() and created_at > now() - interval '1 day';
    if recent >= 10 then raise exception 'Too many quotation requests today. Please message us instead.'; end if;
  end if;
  new.reference_number := 'AJZ-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.quotation_ref_seq')::text, 6, '0');
  return new;
end $$;

create trigger quotations_before_insert before insert on public.quotations
  for each row execute function public.quotation_before_insert();

-- Customers may only: approve / decline a prepared quotation, or cancel an early request.
create or replace function public.guard_quotation_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  allowed text[] := array['status', 'decline_reason', 'customer_decision_at', 'updated_at'];
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'You can only approve, decline or cancel this quotation';
  end if;
  if new.status = old.status then return new; end if;
  if old.status in ('quotation_prepared', 'awaiting_customer_approval') and new.status = 'approved' then
    if old.quoted_amount is null then raise exception 'This quotation has no price yet'; end if;
    new.customer_decision_at := now(); new.decline_reason := null;
  elsif old.status in ('quotation_prepared', 'awaiting_customer_approval') and new.status = 'under_review' then
    if coalesce(btrim(new.decline_reason), '') = '' then raise exception 'Please tell us why you are declining'; end if;
    new.customer_decision_at := now();
  elsif old.status in ('pending_review', 'under_review', 'awaiting_customer_info', 'quotation_prepared', 'awaiting_customer_approval')
        and new.status = 'cancelled' then
    new.customer_decision_at := now();
  else
    raise exception 'This status change is not allowed';
  end if;
  return new;
end $$;

create trigger quotations_guard before update on public.quotations
  for each row execute function public.guard_quotation_update();

create or replace function public.quotation_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare remarks text := nullif(current_setting('ajz.remarks', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.quotation_history (quotation_id, previous_status, new_status, changed_by, remarks)
    values (new.id, null, new.status, auth.uid(), 'Request submitted');
    perform public.notify_staff('new_request', 'New quotation request ' || new.reference_number,
      new.customer_name || ' · ' || new.product_name, '/admin/quotations/' || new.id);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.quotation_history (quotation_id, previous_status, new_status, changed_by, remarks)
    values (new.id, old.status, new.status, auth.uid(),
            coalesce(remarks, case when new.status = 'under_review' and new.decline_reason is not null then 'Customer declined: ' || new.decline_reason end));
    if auth.uid() is distinct from new.customer_id then
      perform public.notify_user(new.customer_id,
        case when new.status in ('quotation_prepared', 'awaiting_customer_approval') then 'quotation_ready'
             when new.status in ('ready_for_pickup', 'for_installation') then 'order_ready'
             else 'quotation_status' end,
        case when new.status in ('quotation_prepared', 'awaiting_customer_approval') then 'Your quotation ' || new.reference_number || ' is ready'
             else new.reference_number || ' is now ' || public.status_label(new.status) end,
        coalesce(remarks, new.project_title), '/account/quotations/' || new.id);
    else
      perform public.notify_staff('quotation_status', new.reference_number || ': customer set ' || public.status_label(new.status),
        new.customer_name || ' · ' || new.project_title, '/admin/quotations/' || new.id);
    end if;
    perform public.log_activity('changed status to ' || public.status_label(new.status), 'quotation', new.reference_number,
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;

  if new.quoted_amount is distinct from old.quoted_amount then
    perform public.log_activity('changed the quoted amount on', 'quotation', new.reference_number,
      jsonb_build_object('from', old.quoted_amount, 'to', new.quoted_amount));
  end if;
  return new;
end $$;

create trigger quotations_after_insert after insert on public.quotations
  for each row execute function public.quotation_after_change();
create trigger quotations_after_update after update on public.quotations
  for each row execute function public.quotation_after_change();

-- Staff helper: change status with remarks in one call (remarks land in quotation_history)
create or replace function public.set_quotation_status(p_quotation uuid, p_status text, p_remarks text default null)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  perform set_config('ajz.remarks', coalesce(p_remarks, ''), true);
  update public.quotations set status = p_status where id = p_quotation;
  if not found then raise exception 'Quotation not found'; end if;
  perform set_config('ajz.remarks', '', true);
end $$;
revoke all on function public.set_quotation_status(uuid, text, text) from public, anon;
grant execute on function public.set_quotation_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Proofs: auto version, customer can only decide on a sent proof
-- ---------------------------------------------------------------------------
create or replace function public.proof_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce(max(version), 0) + 1 into new.version from public.proofs where quotation_id = new.quotation_id;
  new.status := 'sent'; new.decided_at := null;
  return new;
end $$;
create trigger proofs_before_insert before insert on public.proofs
  for each row execute function public.proof_before_insert();

create or replace function public.guard_proof_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare allowed text[] := array['status', 'decided_at'];
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then raise exception 'Not allowed'; end if;
  if old.status <> 'sent' or new.status not in ('approved', 'changes_requested') then raise exception 'This proof has already been decided'; end if;
  if exists (select 1 from public.proofs p where p.quotation_id = old.quotation_id and p.version > old.version) then
    raise exception 'A newer proof version exists';
  end if;
  new.decided_at := now();
  return new;
end $$;
create trigger proofs_guard before update on public.proofs
  for each row execute function public.guard_proof_update();

create or replace function public.proof_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare q public.quotations;
begin
  select * into q from public.quotations where id = new.quotation_id;
  if tg_op = 'INSERT' then
    perform public.notify_user(q.customer_id, 'proof_uploaded', 'New design proof for ' || q.reference_number,
      'Version ' || new.version || ' is ready for your review.', '/account/quotations/' || q.id);
    perform public.log_activity('uploaded proof version ' || new.version || ' for', 'quotation', q.reference_number, '{}'::jsonb);
  elsif new.status is distinct from old.status then
    perform public.notify_staff('proof_decision',
      q.reference_number || ': proof v' || new.version || case when new.status = 'approved' then ' approved' else ' needs changes' end,
      q.customer_name, '/admin/quotations/' || q.id);
  end if;
  return new;
end $$;
create trigger proofs_after_insert after insert on public.proofs for each row execute function public.proof_after_change();
create trigger proofs_after_update after update on public.proofs for each row execute function public.proof_after_change();

-- ---------------------------------------------------------------------------
-- Messages: rate limit, sender check, read receipts only, notifications
-- ---------------------------------------------------------------------------
create or replace function public.message_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  new.sender_id := auth.uid();
  new.read_at := null;
  if new.quotation_id is not null and not exists (select 1 from public.quotations where id = new.quotation_id and customer_id = new.customer_id) then
    raise exception 'Quotation does not belong to this conversation';
  end if;
  select count(*) into recent from public.messages where sender_id = auth.uid() and created_at > now() - interval '1 minute';
  if recent >= 20 then raise exception 'You are sending messages too quickly. Please wait a moment.'; end if;
  return new;
end $$;
create trigger messages_before_insert before insert on public.messages
  for each row execute function public.message_before_insert();

create or replace function public.guard_message_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at') then raise exception 'Messages cannot be edited'; end if;
  if old.sender_id = auth.uid() then raise exception 'You cannot mark your own message as read'; end if;
  return new;
end $$;
create trigger messages_guard before update on public.messages
  for each row execute function public.guard_message_update();

create or replace function public.message_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare ref text; who text;
begin
  select reference_number into ref from public.quotations where id = new.quotation_id;
  if new.sender_id = new.customer_id then
    select full_name into who from public.profiles where id = new.customer_id;
    perform public.notify_staff('new_message', 'New message from ' || coalesce(nullif(who, ''), 'a customer'),
      left(coalesce(nullif(new.body, ''), 'Sent an attachment'), 140), '/admin/messages?customer=' || new.customer_id);
  else
    perform public.notify_user(new.customer_id, 'new_message', 'New message from AJZ Signages' || coalesce(' about ' || ref, ''),
      left(coalesce(nullif(new.body, ''), 'Sent an attachment'), 140), '/account/messages');
  end if;
  return new;
end $$;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.message_after_insert();

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------
create or replace function public.payment_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare q public.quotations; recent int;
begin
  select * into q from public.quotations where id = new.quotation_id;
  if q.id is null then raise exception 'Quotation not found'; end if;
  new.customer_id := q.customer_id;
  if not public.is_staff() then
    if q.customer_id is distinct from auth.uid() then raise exception 'Not your quotation'; end if;
    if q.status not in ('approved', 'in_production', 'ready_for_pickup', 'for_installation') then
      raise exception 'Payments open after you approve the quotation';
    end if;
    if new.method = 'cash' then raise exception 'Cash payments are recorded by AJZ at the shop'; end if;
    if new.receipt_path is null then raise exception 'Please upload your receipt'; end if;
    new.status := 'submitted'; new.verified_by := null; new.verified_at := null; new.admin_note := null; new.official_receipt_no := null;
    select count(*) into recent from public.payments where customer_id = auth.uid() and created_at > now() - interval '1 day';
    if recent >= 10 then raise exception 'Too many payment submissions today'; end if;
  elsif new.status = 'verified' then
    new.verified_by := auth.uid(); new.verified_at := now();
  end if;
  new.payment_number := 'PAY-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.payment_ref_seq')::text, 6, '0');
  return new;
end $$;
create trigger payments_before_insert before insert on public.payments
  for each row execute function public.payment_before_insert();

create or replace function public.guard_payment_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if not public.is_admin() then raise exception 'Only the owner can verify payments'; end if;
  if new.status = 'rejected' and coalesce(btrim(new.admin_note), '') = '' then raise exception 'Add a note so the customer knows what to fix'; end if;
  if new.status = 'verified' and old.status <> 'verified' then new.verified_by := auth.uid(); new.verified_at := now(); end if;
  new.payment_number := old.payment_number; new.customer_id := old.customer_id; new.quotation_id := old.quotation_id;
  return new;
end $$;
create trigger payments_guard before update on public.payments
  for each row execute function public.guard_payment_update();

create or replace function public.payment_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare q public.quotations;
begin
  select * into q from public.quotations where id = new.quotation_id;
  if tg_op = 'INSERT' then
    if new.status = 'submitted' then
      perform public.notify_staff('payment_update', 'Payment to verify: ' || new.payment_number,
        q.customer_name || ' · ' || q.reference_number, '/admin/payments?payment=' || new.id);
    else
      perform public.log_activity('recorded ' || new.method || ' payment ' || new.payment_number || ' for', 'quotation', q.reference_number, '{}'::jsonb);
    end if;
  elsif new.status is distinct from old.status then
    perform public.log_activity(new.status || ' payment ' || new.payment_number || ' for', 'quotation', q.reference_number,
      jsonb_build_object('note', new.admin_note));
    perform public.notify_user(new.customer_id, 'payment_update',
      'Payment ' || new.payment_number || case when new.status = 'verified' then ' verified' else ' needs attention' end,
      coalesce(new.admin_note, q.reference_number), '/account/payments');
  end if;
  -- First verified payment on an approved order starts production
  if new.status = 'verified' and q.status = 'approved' then
    perform set_config('ajz.remarks', 'Payment ' || new.payment_number || ' verified', true);
    update public.quotations set status = 'in_production' where id = q.id;
    perform set_config('ajz.remarks', '', true);
  end if;
  return new;
end $$;
create trigger payments_after_insert after insert on public.payments for each row execute function public.payment_after_change();
create trigger payments_after_update after update on public.payments for each row execute function public.payment_after_change();

-- ---------------------------------------------------------------------------
-- Reviews: only for own completed orders
-- ---------------------------------------------------------------------------
create or replace function public.review_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare q public.quotations;
begin
  select * into q from public.quotations where id = new.quotation_id;
  if q.customer_id is distinct from auth.uid() then raise exception 'You can only review your own orders'; end if;
  if q.status <> 'completed' then raise exception 'You can review an order once it is completed'; end if;
  new.customer_id := auth.uid();
  new.status := 'pending';
  -- Public name is shortened for privacy: "Maria Santos" -> "Maria S."
  new.display_name := coalesce(nullif((
    select case when array_length(parts, 1) > 1 then parts[1] || ' ' || left(parts[array_length(parts, 1)], 1) || '.' else parts[1] end
    from (select regexp_split_to_array(btrim(full_name), '\s+') as parts from public.profiles where id = auth.uid()) x), ''), 'Customer');
  new.product_name := q.product_name;
  perform public.notify_staff('review', 'New review to approve', q.reference_number, '/admin/reviews');
  return new;
end $$;
create trigger reviews_before_insert before insert on public.reviews
  for each row execute function public.review_before_insert();

-- ---------------------------------------------------------------------------
-- Installations → notify customer
-- ---------------------------------------------------------------------------
create or replace function public.installation_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare q public.quotations;
begin
  select * into q from public.quotations where id = new.quotation_id;
  perform public.notify_user(q.customer_id, 'order_ready',
    case when new.type = 'site_visit' then 'Site visit scheduled' else 'Installation scheduled' end,
    to_char(new.scheduled_at at time zone 'Asia/Manila', 'Mon DD, YYYY HH12:MI AM') || coalesce(' · ' || new.location, ''),
    '/account/quotations/' || q.id);
  perform public.log_activity('scheduled ' || replace(new.type, '_', ' ') || ' for', 'quotation', q.reference_number, '{}'::jsonb);
  return new;
end $$;
create trigger installations_after_insert after insert on public.installations
  for each row execute function public.installation_after_insert();

-- ---------------------------------------------------------------------------
-- Activity log for catalog and settings changes
-- ---------------------------------------------------------------------------
create or replace function public.log_content_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  n jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  o jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  r jsonb := coalesce(n, o);
  label text := coalesce(r ->> 'name', r ->> 'setting_key');
begin
  if auth.uid() is null then return null; end if;   -- migrations / service tasks are not user activity
  if tg_table_name = 'products' and tg_op = 'UPDATE' and (n ->> 'starting_price') is distinct from (o ->> 'starting_price') then
    perform public.log_activity('changed starting price of', 'product', label, jsonb_build_object('from', o -> 'starting_price', 'to', n -> 'starting_price'));
  elsif tg_table_name = 'website_settings' then
    perform public.log_activity('changed website setting', 'setting', label, '{}'::jsonb);
  else
    perform public.log_activity(case tg_op when 'INSERT' then 'added' when 'UPDATE' then 'updated' else 'deleted' end || ' product', 'product', label, '{}'::jsonb);
  end if;
  return null;
end $$;
create trigger products_log after insert or update or delete on public.products for each row execute function public.log_content_change();
create trigger settings_log after insert or update on public.website_settings for each row execute function public.log_content_change();

-- ---------------------------------------------------------------------------
-- Contact form throttle (anonymous): at most 30 messages per 10 minutes overall
-- ---------------------------------------------------------------------------
create or replace function public.contact_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.contact_messages where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many messages right now. Please try again later or call us.';
  end if;
  new.handled := false;
  perform public.notify_staff('contact', 'New contact form message', left(new.name || ': ' || new.message, 140), '/admin/messages?tab=contact');
  return new;
end $$;
create trigger contact_before_insert before insert on public.contact_messages
  for each row execute function public.contact_before_insert();

-- ---------------------------------------------------------------------------
-- Customer dashboard counts in one call
-- ---------------------------------------------------------------------------
create or replace function public.mark_thread_read(p_customer uuid, p_quotation uuid)
returns void language plpgsql security invoker set search_path = public as $$
begin
  update public.messages set read_at = now()
  where customer_id = p_customer
    and quotation_id is not distinct from p_quotation
    and read_at is null
    and sender_id <> auth.uid();
end $$;
grant execute on function public.mark_thread_read(uuid, uuid) to authenticated;
