\set ON_ERROR_STOP 1
\set QUIET 1
-- users
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','owner@x.com','{"full_name":"Owner"}'),
 ('00000000-0000-0000-0000-0000000000b1','staff@x.com','{"full_name":"Rose"}'),
 ('00000000-0000-0000-0000-0000000000c1','maria@x.com','{"full_name":"Maria Santos","phone":"09171234567"}'),
 ('00000000-0000-0000-0000-0000000000c2','joel@x.com','{"full_name":"Joel Reyes"}');
update public.profiles set role='admin' where id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='staff' where id='00000000-0000-0000-0000-0000000000b1';
select 'prefs rows', count(*) from public.notification_preferences;

create or replace function pg_temp.expect_fail(sql text, label text) returns text language plpgsql as $$
begin execute sql; return 'FAIL (no error): ' || label;
exception when others then return 'ok: ' || label || ' -> ' || sqlerrm; end $$;

-- as customer C1
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
insert into public.quotations (customer_id, product_name, project_title, description, customer_name, customer_email, customer_phone, quoted_amount, status)
values ('00000000-0000-0000-0000-0000000000c2','LED Signage','Lobby sign','200cm LED sign','Maria Santos','maria@x.com','09171234567', 1, 'approved');
select 'C1 quotation', reference_number, customer_id = auth.uid() as owner_forced, quoted_amount, status from public.quotations;
select pg_temp.expect_fail($$update public.profiles set role='admin' where id=auth.uid()$$, 'customer self-promote');
select pg_temp.expect_fail($$update public.quotations set quoted_amount=1$$, 'customer sets price');
select pg_temp.expect_fail($$update public.quotations set status='approved'$$, 'customer approves unpriced');
update public.profiles set full_name='Maria S Santos', phone='0917' where id=auth.uid();
select 'C1 history', count(*) from public.quotation_history;

-- C2 cannot see C1 data
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',false);
select 'C2 sees quotations', count(*) from public.quotations;
select 'C2 sees profiles', count(*) from public.profiles;

-- staff
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false);
select 'staff notifications', count(*) from public.notifications;
select pg_temp.expect_fail($$update public.quotations set quoted_amount=5000$$, 'staff sets price');
select public.set_quotation_status((select id from public.quotations limit 1), 'under_review', 'Checking files');

-- admin prices and sends
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
update public.quotations set quoted_amount=15000, admin_response='See breakdown';
select public.set_quotation_status((select id from public.quotations limit 1), 'awaiting_customer_approval', 'Quotation ready');
insert into public.proofs (quotation_id, file_name, file_path) select id, 'v1.pdf', '00000000-0000-0000-0000-0000000000c1/x/v1.pdf' from public.quotations;
insert into public.proofs (quotation_id, file_name, file_path) select id, 'v2.pdf', '00000000-0000-0000-0000-0000000000c1/x/v2.pdf' from public.quotations;
select 'proof versions', string_agg(version::text, ',' order by version) from public.proofs;

-- customer approves quote, approves latest proof
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
select 'C1 notifications', count(*), string_agg(title, ' | ' order by created_at) from public.notifications;
select pg_temp.expect_fail($$update public.quotations set status='under_review'$$, 'decline without reason');
update public.quotations set status='approved';
select pg_temp.expect_fail($$update public.proofs set status='approved' where version=1$$, 'approve old proof');
update public.proofs set status='approved' where version=2;
select 'history', string_agg(coalesce(previous_status,'-') || '>' || new_status || coalesce(' ('||remarks||')',''), ' ; ' order by created_at) from public.quotation_history;

-- messages
insert into public.messages (customer_id, quotation_id, body) select auth.uid(), id, 'Hello, can it be wider?' from public.quotations;
select pg_temp.expect_fail($$update public.messages set body='edited'$$, 'edit message');
select pg_temp.expect_fail($$insert into public.messages (customer_id, body) values ('00000000-0000-0000-0000-0000000000c2','spoof')$$, 'message into other thread');

-- payments
select pg_temp.expect_fail($$insert into public.payments (quotation_id, customer_id, method, kind, amount) select id, auth.uid(), 'cash','down_payment',100 from public.quotations$$, 'customer cash');
select pg_temp.expect_fail($$insert into public.payments (quotation_id, customer_id, method, kind, amount) select id, auth.uid(), 'gcash','down_payment',100 from public.quotations$$, 'no receipt');
insert into public.payments (quotation_id, customer_id, method, kind, amount, reference_no, receipt_path, status)
  select id, auth.uid(), 'gcash','down_payment',7500,'1023456','00000000-0000-0000-0000-0000000000c1/x/r.jpg','verified' from public.quotations;
select 'payment', payment_number, status from public.payments;
update public.payments set status='verified'; select 'customer verify -> status', status from public.payments;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false);
select 'staff sees C1 message', count(*) from public.messages;
select public.mark_thread_read('00000000-0000-0000-0000-0000000000c1', (select id from public.quotations));
select 'read_at set', count(*) from public.messages where read_at is not null;
insert into public.messages (customer_id, quotation_id, body) select '00000000-0000-0000-0000-0000000000c1', id, 'Yes, 200 cm works.' from public.quotations;
update public.payments set status='verified'; select 'staff verify -> status', status from public.payments;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select pg_temp.expect_fail($$update public.payments set status='rejected'$$, 'reject without note');
update public.payments set status='verified';
select 'after verify', status from public.quotations;

-- review
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
select pg_temp.expect_fail($$insert into public.reviews (quotation_id, rating, body) select id, 5, 'Great' from public.quotations$$, 'review before completed');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.set_quotation_status((select id from public.quotations), 'completed', 'Installed');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
insert into public.reviews (quotation_id, rating, body) select id, 5, 'Great sign' from public.quotations;
select 'review', display_name, status from public.reviews;

-- storage
insert into storage.objects (bucket_id, name) values ('payment-receipts','00000000-0000-0000-0000-0000000000c1/x/r.jpg');
select pg_temp.expect_fail($$insert into storage.objects (bucket_id, name) values ('payment-receipts','00000000-0000-0000-0000-0000000000c2/x/r.jpg')$$, 'upload to other folder');
select pg_temp.expect_fail($$insert into storage.objects (bucket_id, name) values ('proofs','00000000-0000-0000-0000-0000000000c1/x/p.pdf')$$, 'customer uploads proof');
select pg_temp.expect_fail($$insert into storage.objects (bucket_id, name) values ('product-images','a.jpg')$$, 'customer uploads product image');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',false);
select 'C2 sees C1 receipt', count(*) from storage.objects;
select 'C2 activity', count(*) from public.activity_log;

-- anon
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
select 'anon products', count(*) from public.products;
select 'anon reviews (pending)', count(*) from public.reviews;
insert into public.contact_messages (name, contact, message) values ('Ana','ana@x.com','Hi');
select pg_temp.expect_fail($$select count(*) from public.quotations$$, 'anon reads quotations');
select pg_temp.expect_fail($$select count(*) from public.profiles$$, 'anon reads profiles');

reset role; set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
update public.reviews set status='approved';
select 'admin activity log', count(*), string_agg(action || ' ' || coalesce(entity_id,''), ' | ' order by id) from public.activity_log;
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
select 'anon reviews (approved)', count(*) from public.reviews;
