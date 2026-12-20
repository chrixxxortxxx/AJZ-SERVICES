# AJZ Signages Making Services: website and order system

React + Vite front end, Supabase back end (Postgres, Auth, Storage, Realtime, Edge Functions), deployed on Vercel.

- **Public site:** Home, About, Products & Services (search, filter, detail pages), Gallery (lightbox), Articles, FAQ, Contact (map, contact form), Privacy Policy.
- **Customers:** register / log in / reset password, request quotations with file uploads, approve or decline quotations, approve design proofs, live chat with attachments, pay by GCash / Maya / bank transfer with receipt upload, order tracking, reviews, notification and privacy settings.
- **Admin:** dashboard, quotation management (pricing, status with history, proofs, scheduling), inbox, payment verification, production board, installation calendar, materials stock, products / gallery / articles / reviews, reports with CSV export, team roles and activity log, website settings.

---

## 1. Requirements

- Node.js 20 or newer
- A Supabase project (free tier is fine to start)
- A GitHub account and a Vercel account for deployment

## 2. Set up Supabase

1. Create a project at supabase.com. Note the **Project URL** and the **publishable (anon) key** from *Project Settings → API*.
2. Run the migrations **in order**. Either:
   - **SQL Editor:** open each file in `supabase/migrations/` (0001 → 0005) and run it, or
   - **Supabase CLI:** `npx supabase link --project-ref YOUR_REF` then `npx supabase db push`.

   This creates every table, the security rules (RLS), the storage buckets, the triggers that number quotations (`AJZ-2026-000001`) and payments (`PAY-2026-000001`), status history, notifications, the activity log, and the starting product catalog. Prices, contact details and statistics are left empty on purpose.
3. **Authentication → URL Configuration**
   - Site URL: `http://localhost:5173` while developing, your live domain after deployment
   - Redirect URLs: add `http://localhost:5173/**` and `https://YOUR-DOMAIN/**`
4. **Authentication → Providers → Email:** keep *Confirm email* on. Set the minimum password length to 8.
5. **Make yourself the owner.** Register on the site first, then run in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
   Add staff and installers later from *Admin → Team & activity* (they register first, then you give them a role).
6. **Realtime** (live chat and notifications) is switched on by migration 0003 for the `messages` and `notifications` tables. If you created the project before Realtime was available, enable it under *Database → Publications → supabase_realtime*.

## 3. Run locally

```bash
cp .env.example .env.local      # then fill in the two Supabase values
npm install
npm run dev                     # http://localhost:5173
```

Never put the Supabase **service role** key in `.env.local` or any `VITE_` variable. The browser only needs the URL and publishable key; Row Level Security protects the data.

## 4. Email notifications (optional but recommended)

In-app notifications (the bell, pop-ups, unread badges) work as soon as the database is set up. To also send emails:

1. Create a free account at resend.com and verify your sending domain.
2. Deploy the function and set its secrets:
   ```bash
   npx supabase functions deploy send-notification-email --no-verify-jwt
   npx supabase secrets set RESEND_API_KEY=... EMAIL_FROM="AJZ Signages <notifications@YOUR-DOMAIN>" SITE_URL=https://YOUR-DOMAIN WEBHOOK_SECRET=$(openssl rand -hex 24)
   ```
3. *Database → Webhooks → Create:* table `notifications`, event `INSERT`, type *Supabase Edge Function* → `send-notification-email`, and add the HTTP header `x-webhook-secret` with the same `WEBHOOK_SECRET` value.

Customers choose which emails they get in *Account Settings*. SMS is **not** included: it needs a paid SMS provider (for example Semaphore). The `sms` column is already in `notification_preferences` for when you add one.

## 5. Deploy to Vercel

1. Push this folder to a GitHub repository (`.env.local` is ignored by `.gitignore`).
2. In Vercel: *Add New → Project → Import* the repository. Framework preset: **Vite**.
3. *Settings → Environment Variables:* add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SITE_URL` (your live address, no trailing slash).
4. Deploy. `vercel.json` sends every route to `index.html`, so refreshing `/admin/quotations/...` does not 404, and adds basic security headers.
5. Back in Supabase, update the Site URL and Redirect URLs to the live domain (step 2.3).
6. Generate the sitemap with real product and article links: `SITE_URL=https://YOUR-DOMAIN npm run sitemap`, then commit `public/sitemap.xml` and `public/robots.txt`.

## 6. First things to do as the owner

*Admin → Website settings:* phone, email, WhatsApp, Messenger link, address, Google Maps links, shop hours, service areas, lead time, down payment %, GCash / Maya / bank details and QR codes, hero and workshop photos, business statistics (real figures only; empty ones stay hidden), and the Google search title and description.

*Admin → Products:* add photos and starting prices (optional; "Price on quotation" shows when empty).

*Admin → Gallery:* upload real AJZ project photos. Tick **Demonstration image** for anything that isn't AJZ's own work; it is labelled "Demo image" on the site.

*Privacy Policy:* the page is a draft outline. Have it reviewed before launch (Philippine Data Privacy Act, RA 10173).

## 7. How the main flows work

| Step | Who | What happens |
|---|---|---|
| Request | Customer | Form + files → quotation `AJZ-YYYY-######`, status *Pending Review*, staff notified |
| Price | Owner | Line items + total, *Send quotation* → customer notified |
| Approve | Customer | Approves (or declines with a reason → back to *Under Review*) |
| Proof | Staff → Customer | Upload a PDF exported from CorelDRAW (text converted to curves) or an image; customer approves or requests changes; comments per version |
| Pay | Customer | GCash / Maya / bank transfer + receipt → `PAY-YYYY-######`, owner notified |
| Verify | Owner | Verify (first verified payment moves *Approved → In Production*) or reject with a note |
| Produce | Staff | Production board: In production → Ready for pickup / For installation → Completed |
| Install | Staff | Schedule site visits and installations; customer notified |
| Review | Customer | After *Completed*: star rating + text (+ photo), published after admin approval |

Every status change is written to `quotation_history` with who, when and remarks. Price, payment, proof, role and settings changes are written to `activity_log`, which nobody can edit.

## 8. Security summary

- **Row Level Security on every table.** Customers can only read their own quotations, files, messages and payments. Staff can manage orders but cannot set prices, verify payments or change roles; only the owner can.
- **Database triggers enforce the rules,** not just the screens. Customers cannot change prices, responses or other fields, cannot give themselves a role, and can only make allowed status changes (approve, decline with reason, cancel early). Payments need a receipt and an approved quotation. Reviews need a completed order. Messages cannot be edited.
- **Rate limits in the database:** 10 quotation requests per customer per day, 20 messages per minute, 10 payment submissions per day, and a global cap on the anonymous contact form (plus a hidden honeypot field).
- **Private files** (quotation attachments, chat files, proofs, receipts, review photos) live in private buckets under `<customer id>/…` and open through short-lived signed links. Public buckets hold only website images.
- **No HTML from the database is rendered.** Article and message text is shown as plain text.
- `supabase/tests/security_test.sql` checks these rules role by role (see below).

## 9. Testing

**Database rules** (needs a local Postgres 15+; the stub mimics Supabase's `auth` and `storage` schemas):
```bash
createdb ajz_test
psql -d ajz_test -f supabase/tests/local_supabase_stub.sql
for f in supabase/migrations/*.sql; do psql -d ajz_test -v ON_ERROR_STOP=1 -f "$f"; done
psql -d ajz_test -f supabase/tests/security_test.sql      # every line should start with "ok:" or show expected values
```

**Manual checklist after deploying:** register → verify email → log in → request a quotation with a PDF and a .cdr file → as owner, price it and send → as customer, approve → upload a proof → approve it → pay with a receipt → as owner, verify → check the job moved to *In production* → move it to *Completed* → leave a review → approve it → see it on the home page. Also try opening another customer's quotation URL (it should show "not found"), refreshing a deep link, and the site on a phone.

## 10. Project structure

```
src/
  components/  common (states, files, modal, SEO), layout (public + portal shells, bell, route guard),
               chat (live thread), quotation (tracking, proofs, specs), forms (image upload)
  contexts/    Auth, Settings, Toast
  hooks/       useAsync, useSignedUrl, useNotifications
  lib/         supabase client, constants, formatting, file helpers
  services/    products, content, quotations, messages, payments
  pages/       public/, auth/, account/ (customer), admin/
  styles/      base, components, layout, pages (plain CSS, no Tailwind)
supabase/
  migrations/  schema, functions & triggers, RLS, storage, seed
  functions/   send-notification-email
  tests/       local stub + security tests
scripts/       generate-sitemap.mjs
```

## 11. Not included yet

- **Online card / e-wallet checkout** (PayMongo, HitPay). Payments are GCash / Maya / bank transfer with receipt upload, plus cash recorded by the owner. A gateway can be added later as another payment method.
- **SMS notifications** (needs an SMS provider).
- **Drawing on PDFs.** Proofs and PDF attachments open in the browser's PDF viewer, with comments beside them. An open-source markup viewer such as EmbedPDF can be added to the proof panel later.
- **Previewing .cdr files in the browser.** CorelDRAW files are stored and downloaded to open in CorelDRAW; browsers cannot display them.
- **BIR official receipts.** The quotation PDF and payment records are not official receipts.
