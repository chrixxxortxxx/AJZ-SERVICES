-- AJZ Signages Making Services: core schema
-- Run order: 0001_schema → 0002_functions_triggers → 0003_rls → 0004_storage → 0005_seed

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user). Roles: customer, staff, installer, admin.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null default '' check (char_length(full_name) <= 120),
  email         text,
  phone         text check (phone is null or char_length(phone) <= 30),
  business_name text check (business_name is null or char_length(business_name) <= 120),
  role          text not null default 'customer' check (role in ('customer', 'staff', 'installer', 'admin')),
  avatar_url    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event   text not null check (event in ('quotation_ready', 'quotation_status', 'proof_uploaded', 'payment_update', 'order_ready', 'new_message')),
  email   boolean not null default true,
  sms     boolean not null default false,
  primary key (user_id, event)
);

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.product_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.products (
  id             uuid primary key default gen_random_uuid(),
  category_id    uuid references public.product_categories (id) on delete set null,
  name           text not null check (char_length(name) between 1 and 120),
  slug           text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description    text not null default '',
  uses           text not null default '',
  customization  jsonb not null default '[]'::jsonb,  -- [{ "label": "Material", "value": "Acrylic, PVC…" }]
  starting_price numeric(12, 2) check (starting_price is null or starting_price >= 0),
  price_unit     text,
  image_url      text,
  image_path     text,
  featured       boolean not null default false,
  is_active      boolean not null default true,
  availability   text not null default 'made_to_order' check (availability in ('made_to_order', 'available', 'unavailable')),
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_active_featured_idx on public.products (is_active, featured);

create table public.product_images (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products (id) on delete cascade,
  image_url     text not null,
  file_path     text,
  display_order int not null default 0,
  created_at    timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, display_order);

-- ---------------------------------------------------------------------------
-- Quotations
-- Status flow: pending_review → under_review → (awaiting_customer_info) → quotation_prepared
--   → awaiting_customer_approval → approved → in_production → ready_for_pickup / for_installation
--   → completed.  Side exits: rejected (by AJZ), cancelled (by customer or AJZ).
-- ---------------------------------------------------------------------------
create sequence public.quotation_ref_seq;

create table public.quotations (
  id                    uuid primary key default gen_random_uuid(),
  reference_number      text not null unique default '',
  customer_id           uuid not null references public.profiles (id) on delete restrict,
  product_id            uuid references public.products (id) on delete set null,
  product_name          text not null check (char_length(product_name) between 1 and 120),
  project_title         text not null check (char_length(project_title) between 1 and 160),
  description           text not null check (char_length(description) between 1 and 5000),
  quantity              int not null default 1 check (quantity between 1 and 100000),
  dimensions            text check (dimensions is null or char_length(dimensions) <= 200),
  material              text check (material is null or char_length(material) <= 200),
  preferred_color       text check (preferred_color is null or char_length(preferred_color) <= 200),
  installation_required boolean not null default false,
  project_location      text check (project_location is null or char_length(project_location) <= 300),
  target_date           date,
  additional_notes      text check (additional_notes is null or char_length(additional_notes) <= 3000),
  customer_name         text not null check (char_length(customer_name) between 1 and 120),
  customer_email        text not null check (char_length(customer_email) between 3 and 200),
  customer_phone        text not null check (char_length(customer_phone) between 5 and 30),
  business_name         text check (business_name is null or char_length(business_name) <= 120),
  quoted_amount         numeric(12, 2) check (quoted_amount is null or quoted_amount >= 0),
  quote_breakdown       jsonb not null default '[]'::jsonb, -- [{ "description": "...", "qty": 1, "unit_price": 0 }]
  admin_response        text,
  valid_until           date,
  expected_completion   date,
  status                text not null default 'pending_review' check (status in (
                          'pending_review', 'under_review', 'awaiting_customer_info', 'quotation_prepared',
                          'awaiting_customer_approval', 'approved', 'in_production', 'ready_for_pickup',
                          'for_installation', 'completed', 'rejected', 'cancelled')),
  decline_reason        text check (decline_reason is null or char_length(decline_reason) <= 1000),
  customer_decision_at  timestamptz,
  assigned_to           uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index quotations_customer_idx on public.quotations (customer_id, created_at desc);
create index quotations_status_idx on public.quotations (status, created_at desc);

create table public.quotation_attachments (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  uploaded_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  file_name    text not null,
  file_path    text not null unique,
  file_type    text,
  file_size    bigint check (file_size is null or file_size <= 52428800),
  uploaded_at  timestamptz not null default now()
);
create index quotation_attachments_q_idx on public.quotation_attachments (quotation_id);

create table public.quotation_history (
  id              uuid primary key default gen_random_uuid(),
  quotation_id    uuid not null references public.quotations (id) on delete cascade,
  previous_status text,
  new_status      text not null,
  changed_by      uuid references public.profiles (id) on delete set null,
  remarks         text,
  created_at      timestamptz not null default now()
);
create index quotation_history_q_idx on public.quotation_history (quotation_id, created_at);

-- Design proofs (versions uploaded by AJZ, approved or sent back by the customer)
create table public.proofs (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  version      int not null default 0,
  file_name    text not null,
  file_path    text not null unique,
  file_type    text,
  note         text,
  status       text not null default 'sent' check (status in ('sent', 'approved', 'changes_requested')),
  uploaded_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (quotation_id, version)
);

create table public.proof_comments (
  id         uuid primary key default gen_random_uuid(),
  proof_id   uuid not null references public.proofs (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index proof_comments_proof_idx on public.proof_comments (proof_id, created_at);

-- ---------------------------------------------------------------------------
-- Messaging (one thread per customer + quotation; quotation_id null = general thread)
-- ---------------------------------------------------------------------------
create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid not null references public.profiles (id) on delete cascade,
  quotation_id uuid references public.quotations (id) on delete cascade,
  sender_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body         text not null default '' check (char_length(body) <= 4000),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index messages_thread_idx on public.messages (customer_id, quotation_id, created_at);
create index messages_unread_idx on public.messages (customer_id) where read_at is null;

create table public.message_attachments (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  file_name  text not null,
  file_path  text not null unique,
  file_type  text,
  file_size  bigint check (file_size is null or file_size <= 20971520),
  created_at timestamptz not null default now()
);
create index message_attachments_msg_idx on public.message_attachments (message_id);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  event      text not null,
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Payments (manual GCash / Maya / bank transfer with receipt, or cash recorded by AJZ)
-- ---------------------------------------------------------------------------
create sequence public.payment_ref_seq;

create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  payment_number text not null unique default '',
  quotation_id   uuid not null references public.quotations (id) on delete restrict,
  customer_id    uuid not null references public.profiles (id) on delete restrict,
  method         text not null check (method in ('gcash', 'maya', 'bank_transfer', 'cash')),
  kind           text not null check (kind in ('down_payment', 'full_payment', 'balance')),
  amount         numeric(12, 2) not null check (amount > 0),
  reference_no   text check (reference_no is null or char_length(reference_no) <= 80),
  paid_on        date,
  receipt_path   text,
  status         text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  admin_note     text,
  official_receipt_no text,
  verified_by    uuid references public.profiles (id) on delete set null,
  verified_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index payments_quotation_idx on public.payments (quotation_id);
create index payments_status_idx on public.payments (status, created_at desc);

-- ---------------------------------------------------------------------------
-- Reviews (only from completed orders, published after admin approval)
-- ---------------------------------------------------------------------------
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null unique references public.quotations (id) on delete cascade,
  customer_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  display_name text not null default '',
  product_name text not null default '',
  rating       int not null check (rating between 1 and 5),
  body         text not null check (char_length(body) between 1 and 2000),
  photo_path   text,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Operations: installations calendar, materials stock, activity log
-- ---------------------------------------------------------------------------
create table public.installations (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  type         text not null default 'installation' check (type in ('installation', 'site_visit')),
  scheduled_at timestamptz not null,
  location     text,
  installer_id uuid references public.profiles (id) on delete set null,
  notes        text,
  status       text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled')),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
create index installations_when_idx on public.installations (scheduled_at);

create table public.materials (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 120),
  category      text,
  quantity      numeric(12, 2) not null default 0 check (quantity >= 0),
  unit          text not null default 'pcs',
  reorder_level numeric(12, 2) not null default 0 check (reorder_level >= 0),
  notes         text,
  updated_at    timestamptz not null default now()
);

create table public.activity_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_log_created_idx on public.activity_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Content: gallery, articles, settings, contact form
-- ---------------------------------------------------------------------------
create table public.gallery_projects (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 1 and 160),
  slug            text not null unique check (slug ~ '^[a-z0-9-]+$'),
  category        text not null check (category in ('signage_branding', 'retail_displays', 'custom_boxes', 'other')),
  description     text not null default '',
  cover_image     text,
  cover_path      text,
  is_demo         boolean not null default false,  -- true = demonstration image, labelled on the site
  is_featured     boolean not null default false,
  is_published    boolean not null default false,
  completion_date date,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.gallery_images (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.gallery_projects (id) on delete cascade,
  image_url     text not null,
  file_path     text,
  display_order int not null default 0,
  created_at    timestamptz not null default now()
);
create index gallery_images_project_idx on public.gallery_images (project_id, display_order);

create table public.article_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  slug       text not null unique check (slug ~ '^[a-z0-9-]+$'),
  created_at timestamptz not null default now()
);

create table public.articles (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 200),
  slug         text not null unique check (slug ~ '^[a-z0-9-]+$'),
  excerpt      text not null default '',
  content      text not null default '',
  cover_image  text,
  cover_path   text,
  category_id  uuid references public.article_categories (id) on delete set null,
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  author_id    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index articles_published_idx on public.articles (status, published_at desc);

create table public.website_settings (
  id            uuid primary key default gen_random_uuid(),
  setting_key   text not null unique check (setting_key ~ '^[a-z0-9_]+$'),
  setting_value jsonb not null default 'null'::jsonb,
  updated_at    timestamptz not null default now()
);

create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  contact    text not null check (char_length(contact) between 3 and 200),
  message    text not null check (char_length(message) between 1 and 3000),
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
