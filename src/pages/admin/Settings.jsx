import { useEffect, useState } from 'react';
import Seo from '../../components/common/Seo';
import ImageField from '../../components/forms/ImageField';
import { FormError } from '../../components/common/States';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';

const TEXT_KEYS = [
  ['business_name', 'Business name'], ['tagline', 'Tagline (footer)'], ['address', 'Address'], ['phone', 'Contact number'],
  ['email', 'Email'], ['whatsapp', 'WhatsApp number'], ['messenger_url', 'Messenger link (m.me/…)'], ['facebook_url', 'Facebook page link'],
  ['instagram_url', 'Instagram link'], ['maps_url', 'Google Maps share link'], ['maps_embed_url', 'Google Maps embed link (from Share → Embed a map, the src="…" part)'],
  ['shop_hours', 'Shop hours'], ['service_areas', 'Service areas'], ['lead_time', 'Typical lead time'], ['minimum_order', 'Minimum order (FAQ answer)'],
  ['privacy_contact', 'Data protection contact (name and email)'], ['privacy_retention', 'How long customer data is kept'],
];

export default function Settings() {
  const { settings, loading, reload } = useSettings();
  const toast = useToast();
  const [f, setF] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || f) return; // wait for the real values so saving never wipes them
    const v = (k, d) => (settings[k] === undefined || settings[k] === null ? d : settings[k]);
    setF({
      ...Object.fromEntries(TEXT_KEYS.map(([k]) => [k, v(k, '')])),
      down_payment_percent: v('down_payment_percent', ''),
      logo_url: v('logo_url', null),
      gcash: v('gcash', {}), maya: v('maya', {}), bank: v('bank', {}),
      stats: v('stats', {}), hero: v('hero', {}), about: v('about', {}), seo: v('seo', {}),
    });
  }, [settings, loading, f]);

  if (!f) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setIn = (k, sub) => (e) => setF({ ...f, [k]: { ...f[k], [sub]: e.target.value } });
  const nullIfEmpty = (x) => (x === '' || x === undefined ? null : x);
  const cleanObj = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [k, nullIfEmpty(typeof x === 'string' ? x.trim() : x)]));

  const save = async () => {
    const dp = f.down_payment_percent === '' ? null : Number(f.down_payment_percent);
    if (dp !== null && (dp < 0 || dp > 100)) return setError('Down payment must be between 0 and 100%.');
    for (const k of ['years', 'projects', 'clients']) {
      const x = f.stats[k];
      if (x !== '' && x !== null && x !== undefined && (!Number.isFinite(Number(x)) || Number(x) < 0)) return setError('Statistics must be positive numbers, or left empty.');
    }
    setBusy(true);
    setError('');
    try {
      const rows = [
        ...TEXT_KEYS.map(([k]) => ({ setting_key: k, setting_value: nullIfEmpty(String(f[k] ?? '').trim()) })),
        { setting_key: 'down_payment_percent', setting_value: dp },
        { setting_key: 'logo_url', setting_value: f.logo_url || null },
        { setting_key: 'gcash', setting_value: cleanObj(f.gcash) },
        { setting_key: 'maya', setting_value: cleanObj(f.maya) },
        { setting_key: 'bank', setting_value: cleanObj(f.bank) },
        { setting_key: 'stats', setting_value: Object.fromEntries(['years', 'projects', 'clients'].map((k) => [k, f.stats[k] === '' || f.stats[k] === undefined ? null : Number(f.stats[k])])) },
        { setting_key: 'hero', setting_value: cleanObj(f.hero) },
        { setting_key: 'about', setting_value: cleanObj(f.about) },
        { setting_key: 'seo', setting_value: cleanObj(f.seo) },
      ];
      unwrap(await supabase.from('website_settings').upsert(rows, { onConflict: 'setting_key' }));
      await reload();
      toast('Website settings saved.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const textField = ([k, label]) => (
    <label key={k} className="field">{label}{k === 'shop_hours' ? <textarea rows={3} value={f[k]} onChange={set(k)} /> : <input value={f[k]} onChange={set(k)} />}</label>
  );

  return (
    <>
      <Seo title="Website settings" noindex />
      <div className="page-title">
        <div><div className="muted small">Fills the brackets on the public pages, quotation PDF, payment page and footer. Leave a field empty to show a placeholder instead.</div><h1>Website settings</h1></div>
        <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
      <FormError>{error}</FormError>
      <section className="card">
        <h2>Business and contact</h2>
        <div className="form-grid">{TEXT_KEYS.slice(0, 11).map(textField)}</div>
        <ImageField label="Logo (optional, replaces the AJZ text mark)" bucket="site-assets" folder="brand" value={{ url: f.logo_url }} onChange={(v) => setF({ ...f, logo_url: v.url })} aspect="3 / 1" />
      </section>
      <section className="card">
        <h2>Home page</h2>
        <div className="form-grid">
          <label className="field">Hero headline<input value={f.hero.title || ''} onChange={setIn('hero', 'title')} /></label>
          <label className="field">Hero text<input value={f.hero.subtitle || ''} onChange={setIn('hero', 'subtitle')} /></label>
          <label className="field">About heading<input value={f.about.heading || ''} onChange={setIn('about', 'heading')} /></label>
        </div>
        <label className="field">About text<textarea rows={4} value={f.about.text || ''} onChange={setIn('about', 'text')} /></label>
        <div className="form-grid">
          <ImageField label="Hero photo (real signage work)" bucket="site-assets" folder="home" value={{ url: f.hero.image_url }} onChange={(v) => setF({ ...f, hero: { ...f.hero, image_url: v.url } })} />
          <ImageField label="About / workshop photo" bucket="site-assets" folder="home" value={{ url: f.about.image_url }} onChange={(v) => setF({ ...f, about: { ...f.about, image_url: v.url } })} />
        </div>
        <h3 style={{ fontSize: 16 }}>Business statistics</h3>
        <p className="muted xs">Shown only when filled in. Enter real figures only.</p>
        <div className="form-grid">
          <label className="field">Years of experience<input type="number" min="0" value={f.stats.years ?? ''} onChange={setIn('stats', 'years')} /></label>
          <label className="field">Completed projects<input type="number" min="0" value={f.stats.projects ?? ''} onChange={setIn('stats', 'projects')} /></label>
          <label className="field">Satisfied clients<input type="number" min="0" value={f.stats.clients ?? ''} onChange={setIn('stats', 'clients')} /></label>
        </div>
      </section>
      <section className="card">
        <h2>Orders and payments</h2>
        <div className="form-grid">
          {TEXT_KEYS.slice(11, 15).map(textField)}
          <label className="field">Down payment (%)<input type="number" min="0" max="100" value={f.down_payment_percent ?? ''} onChange={set('down_payment_percent')} /></label>
        </div>
        <div className="grid-3">
          {[['gcash', 'GCash'], ['maya', 'Maya'], ['bank', 'Bank transfer']].map(([k, label]) => (
            <div key={k} className="stack-sm">
              <h3 style={{ fontSize: 16 }}>{label}</h3>
              {k === 'bank' && <label className="field">Bank<input value={f.bank.bank || ''} onChange={setIn('bank', 'bank')} /></label>}
              <label className="field">Account name<input value={f[k].name || ''} onChange={setIn(k, 'name')} /></label>
              <label className="field">Account number<input value={f[k].number || ''} onChange={setIn(k, 'number')} /></label>
              <ImageField label={`${label} QR code`} bucket="site-assets" folder="payments" value={{ url: f[k].qr_url }} onChange={(v) => setF({ ...f, [k]: { ...f[k], qr_url: v.url } })} aspect="1 / 1" />
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>Search engines and privacy</h2>
        <div className="form-grid">
          <label className="field">Search title (shows in Google)<input value={f.seo.title || ''} maxLength={70} onChange={setIn('seo', 'title')} /></label>
          <label className="field">Search description<input value={f.seo.description || ''} maxLength={160} onChange={setIn('seo', 'description')} /></label>
          <label className="field">Google Business Profile link<input value={f.seo.google_business_url || ''} onChange={setIn('seo', 'google_business_url')} /></label>
          {TEXT_KEYS.slice(15).map(textField)}
        </div>
      </section>
      <div><button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button></div>
    </>
  );
}
