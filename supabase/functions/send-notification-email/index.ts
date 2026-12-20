// Supabase Edge Function: email a notification when a row is inserted into public.notifications.
// Trigger: Database Webhook (Supabase dashboard → Database → Webhooks) on INSERT into notifications,
// POSTing to this function with header  x-webhook-secret: <WEBHOOK_SECRET>.
//
// Secrets (supabase secrets set …):
//   RESEND_API_KEY   API key from resend.com (or swap sendEmail() for another provider)
//   EMAIL_FROM       e.g. "AJZ Signages <notifications@yourdomain.com>" (domain verified in Resend)
//   SITE_URL         e.g. https://ajzsignages.com
//   WEBHOOK_SECRET   any long random string, also set in the webhook header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to Edge Functions automatically.
// The service role key stays on the server; it is never sent to the browser.

import { createClient } from 'npm:@supabase/supabase-js@2';

const CUSTOMER_EVENTS = ['quotation_ready', 'quotation_status', 'proof_uploaded', 'payment_update', 'order_ready', 'new_message'];

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

async function sendEmail(to: string, subject: string, html: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM'), to, subject, html }),
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Unauthorized', { status: 401 });

  let payload: { type?: string; table?: string; record?: Record<string, string | null> };
  try {
    payload = await req.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const n = payload.record;
  if (payload.table !== 'notifications' || payload.type !== 'INSERT' || !n?.id) return new Response('Ignored', { status: 200 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data: profile } = await admin.from('profiles').select('email, full_name, role').eq('id', n.user_id).single();
  if (!profile?.email) return new Response('No email', { status: 200 });

  // Customers choose per event in Account Settings; team members always get their work alerts.
  if (CUSTOMER_EVENTS.includes(n.event!) && profile.role === 'customer') {
    const { data: pref } = await admin.from('notification_preferences').select('email').eq('user_id', n.user_id).eq('event', n.event).maybeSingle();
    if (pref && pref.email === false) return new Response('Email turned off by user', { status: 200 });
  }

  const site = (Deno.env.get('SITE_URL') || '').replace(/\/$/, '');
  const link = n.link ? `${site}${n.link}` : site;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">
      <div style="background:#000;padding:18px 24px"><span style="background:#D20E12;color:#fff;font-weight:800;padding:6px 8px">AJZ</span>
        <span style="color:#fff;font-weight:700;letter-spacing:.08em;margin-left:8px">SIGNAGES</span></div>
      <div style="padding:24px;border:1px solid #eee;border-top:0">
        <p style="margin:0 0 8px">Hi ${escapeHtml(profile.full_name || 'there')},</p>
        <h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(n.title || '')}</h1>
        ${n.body ? `<p style="color:#444;margin:0 0 20px">${escapeHtml(n.body)}</p>` : ''}
        <a href="${encodeURI(link)}" style="display:inline-block;background:#D20E12;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px">Open in your account</a>
        <p style="color:#888;font-size:12px;margin-top:24px">You can choose which emails you get in Account Settings.</p>
      </div>
    </div>`;

  try {
    await sendEmail(profile.email, n.title || 'Update from AJZ Signages', html);
    await admin.from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', n.id);
    return new Response('Sent', { status: 200 });
  } catch (e) {
    console.error(e);
    // Return 500 so the failure shows in the webhook logs; the in-app notification already exists.
    return new Response('Email failed', { status: 500 });
  }
});
