import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isConfigured = Boolean(url && key);

if (!isConfigured) {
  // Shown in the browser console; the app also shows a setup notice instead of failing silently.
  console.error('Supabase is not configured. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
}

export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const siteUrl = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '');

/** Throw a readable error from a Supabase response. */
export function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error));
  return data;
}

export function friendlyError(error) {
  const msg = error?.message || String(error || 'Something went wrong');
  if (/row-level security|permission denied/i.test(msg)) return 'You do not have permission to do that.';
  if (/JWT|token/i.test(msg)) return 'Your session expired. Please log in again.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network problem. Check your connection and try again.';
  if (/duplicate key/i.test(msg)) return 'That already exists. Try a different name or address.';
  return msg;
}
