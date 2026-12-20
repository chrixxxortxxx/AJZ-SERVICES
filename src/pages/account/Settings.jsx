import { useEffect, useState } from 'react';
import Seo from '../../components/common/Seo';
import { FormError, Spinner } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { NOTIFICATION_EVENTS } from '../../lib/constants';
import { isPhone } from '../../lib/format';

function Profile() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ full_name: '', phone: '', business_name: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => profile && setF({ full_name: profile.full_name || '', phone: profile.phone || '', business_name: profile.business_name || '' }), [profile]);

  const save = async (e) => {
    e.preventDefault();
    if (f.full_name.trim().length < 2) return setError('Enter your full name.');
    if (f.phone && !isPhone(f.phone)) return setError('Enter a valid contact number.');
    setBusy(true);
    setError('');
    try {
      unwrap(await supabase.from('profiles').update({ full_name: f.full_name.trim(), phone: f.phone.trim() || null, business_name: f.business_name.trim() || null }).eq('id', profile.id));
      await refreshProfile();
      toast('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={save}>
      <h2>Profile</h2>
      <label className="field">Full name<input autoComplete="name" maxLength={120} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
      <label className="field">Business name <span className="opt">Optional</span><input maxLength={120} value={f.business_name} onChange={(e) => setF({ ...f, business_name: e.target.value })} /></label>
      <label className="field">Contact number<input type="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <label className="field">Email<input value={profile?.email || ''} disabled /><span className="hint">To change your email, message AJZ.</span></label>
      <FormError>{error}</FormError>
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

function Password() {
  const { profile, updatePassword } = useAuth();
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Use at least 8 characters with letters and a number.');
    setBusy(true);
    setError('');
    try {
      // Re-check the current password before changing it.
      const { error: authErr } = await supabase.auth.signInWithPassword({ email: profile.email, password: cur });
      if (authErr) throw new Error('Your current password is not correct.');
      await updatePassword(pw);
      setCur('');
      setPw('');
      toast('Password changed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={save}>
      <h2>Password</h2>
      <label className="field">Current password<input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></label>
      <label className="field">New password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      <FormError>{error}</FormError>
      <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} disabled={busy || !cur || !pw}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}

function Alerts() {
  const { user } = useAuth();
  const toast = useToast();
  const state = useAsync(async () => unwrap(await supabase.from('notification_preferences').select('*').eq('user_id', user.id)), [user.id]);
  const prefs = Object.fromEntries((state.data || []).map((p) => [p.event, p]));

  const toggle = async (event) => {
    const next = !(prefs[event]?.email ?? true);
    state.setData((rows) => {
      const list = rows || [];
      return list.some((r) => r.event === event) ? list.map((r) => (r.event === event ? { ...r, email: next } : r)) : [...list, { user_id: user.id, event, email: next, sms: false }];
    });
    const { error } = await supabase.from('notification_preferences').upsert({ user_id: user.id, event, email: next, sms: prefs[event]?.sms ?? false });
    if (error) {
      toast('Could not save that setting.', 'error');
      state.reload();
    }
  };

  return (
    <section className="card">
      <h2>Notifications</h2>
      <p className="muted small">In-app notifications are always on. Choose which ones also come by email.</p>
      {state.loading && !state.data ? <Spinner /> : (
        <div className="stack-sm">
          {NOTIFICATION_EVENTS.map((e) => (
            <label key={e.event} className="check" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
              <span>{e.label}</span>
              <span className="row small muted">Email <input type="checkbox" checked={prefs[e.event]?.email ?? true} onChange={() => toggle(e.event)} /></span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}

function Privacy() {
  const { user } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState('');

  const download = async () => {
    setBusy('download');
    try {
      const [profile, quotations, messages, payments, reviews] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('quotations').select('*, attachments:quotation_attachments(file_name, uploaded_at), history:quotation_history(*)').eq('customer_id', user.id),
        supabase.from('messages').select('body, created_at, quotation_id, sender_id').eq('customer_id', user.id),
        supabase.from('payments').select('payment_number, method, kind, amount, reference_no, paid_on, status, created_at').eq('customer_id', user.id),
        supabase.from('reviews').select('rating, body, status, created_at').eq('customer_id', user.id),
      ]);
      const data = { exported_at: new Date().toISOString(), profile: profile.data, quotations: quotations.data, messages: messages.data, payments: payments.data, reviews: reviews.data };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'my-ajz-data.json';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast('Could not prepare your data. Try again.', 'error');
    } finally {
      setBusy('');
    }
  };

  const requestDeletion = async () => {
    if (!window.confirm('Send a request to AJZ to delete your account and personal data?')) return;
    setBusy('delete');
    const { error } = await supabase.from('messages').insert({ customer_id: user.id, body: 'Account deletion request: please delete my account and personal data. (Sent from Account Settings.)' });
    setBusy('');
    toast(error ? 'Could not send the request.' : 'Request sent. AJZ will confirm by message.', error ? 'error' : 'success');
  };

  return (
    <section className="card">
      <h2>Your data and privacy</h2>
      <p className="muted small">We keep your details only to process your orders. See our <a href="/privacy">Privacy Policy</a>.</p>
      <div className="row">
        <button className="btn btn-ghost" disabled={!!busy} onClick={download}>{busy === 'download' ? 'Preparing…' : 'Download my data'}</button>
        <button className="btn btn-danger" disabled={!!busy} onClick={requestDeletion}>Request account deletion</button>
      </div>
    </section>
  );
}

export default function Settings() {
  return (
    <>
      <Seo title="Account settings" noindex />
      <div className="page-title"><h1>Account settings</h1></div>
      <div className="split">
        <div className="main-col" style={{ flex: '1 1 380px' }}>
          <Profile />
          <Password />
        </div>
        <div className="side-col" style={{ flex: '1 1 420px' }}>
          <Alerts />
          <Privacy />
        </div>
      </div>
    </>
  );
}
