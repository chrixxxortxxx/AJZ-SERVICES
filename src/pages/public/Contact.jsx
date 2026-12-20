import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Clock, Phone, Mail } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { FormError } from '../../components/common/States';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase, friendlyError } from '../../lib/supabase';
import { orPlaceholder, waLink, telLink } from '../../lib/format';

export default function Contact() {
  const { s } = useSettings();
  const [form, setForm] = useState({ name: '', contact: '', message: '', website: '' });
  const [state, setState] = useState({ sending: false, sent: false, error: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const embed = s('maps_embed_url');
  const wa = waLink(s('whatsapp'));

  const submit = async (e) => {
    e.preventDefault();
    if (form.website) return; // honeypot: bots fill hidden fields
    if (!form.name.trim() || form.contact.trim().length < 3 || !form.message.trim()) {
      return setState({ sending: false, sent: false, error: 'Please fill in your name, how to reach you, and your message.' });
    }
    setState({ sending: true, sent: false, error: '' });
    const { error } = await supabase.from('contact_messages').insert({ name: form.name.trim().slice(0, 120), contact: form.contact.trim().slice(0, 200), message: form.message.trim().slice(0, 3000) });
    setState({ sending: false, sent: !error, error: error ? friendlyError(error) : '' });
  };

  return (
    <>
      <Seo title="Contact" description="Visit or message AJZ Signages in Agdao, Davao City. Shop hours, phone, email and map." />
      <section className="container stack-lg" style={{ padding: '72px 32px 96px', gap: 40 }}>
        <div>
          <div className="label">Contact</div>
          <h1 className="h1" style={{ margin: '12px 0 0' }}>Visit or message the shop</h1>
        </div>
        <div className="split">
          <div className="main-col" style={{ flex: '3 1 520px' }}>
            <div className="map-box">
              {embed ? (
                <iframe title="Map to AJZ Signages" src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
              ) : (
                <div className="state" style={{ height: '100%', justifyContent: 'center' }}>
                  <MapPin size={34} color="var(--red)" aria-hidden />
                  <p>Map appears here once the Google Maps embed link is added in Website settings.</p>
                </div>
              )}
            </div>
          </div>
          <div className="side-col card" style={{ flex: '2 1 340px', gap: 18 }}>
            <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <MapPin size={20} color="var(--red)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
              <div><strong>Address</strong><div className="muted">{s('address', 'Agdao, Davao City, Davao Region, Philippines')}</div></div>
            </div>
            <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <Clock size={20} color="var(--red)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
              <div><strong>Shop hours</strong><div className="muted" style={{ whiteSpace: 'pre-line' }}>{orPlaceholder(s('shop_hours'), 'Shop hours')}</div></div>
            </div>
            <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <Phone size={20} color="var(--red)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
              <div><strong>Phone</strong><div className="muted">{orPlaceholder(s('phone'), 'Phone')}</div></div>
            </div>
            <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <Mail size={20} color="var(--red)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
              <div><strong>Email</strong><div className="muted">{orPlaceholder(s('email'), 'Email')}</div></div>
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 'auto' }}>
              {s('maps_url') && <a className="btn" href={s('maps_url')} target="_blank" rel="noopener noreferrer">Get directions</a>}
              {telLink(s('phone')) && <a className="btn btn-ghost" href={telLink(s('phone'))}>Call us</a>}
              {s('messenger_url') && <a className="btn btn-ghost" href={s('messenger_url')} target="_blank" rel="noopener noreferrer">Messenger</a>}
              {wa && <a className="btn btn-ghost" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
            </div>
          </div>
        </div>
        <form className="card" style={{ maxWidth: 760 }} onSubmit={submit} noValidate>
          <h2 style={{ fontSize: 22 }}>Send a quick message</h2>
          <p className="muted small">No account needed. For a price, use <Link to="/request-quotation">Request a Quotation</Link> so you can track it.</p>
          {state.sent ? (
            <div className="alert alert-success" role="status">Thanks! Your message reached the AJZ inbox. We will reply by email or phone.</div>
          ) : (
            <>
              <div className="form-grid">
                <label className="field">Name<input autoComplete="name" value={form.name} maxLength={120} onChange={set('name')} required /></label>
                <label className="field">Email or mobile<input value={form.contact} maxLength={200} onChange={set('contact')} required /></label>
              </div>
              <label className="field">Message<textarea rows={4} value={form.message} maxLength={3000} onChange={set('message')} required /></label>
              <label className="honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
              <FormError>{state.error}</FormError>
              <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={state.sending}>{state.sending ? 'Sending…' : 'Send message'}</button>
            </>
          )}
        </form>
      </section>
    </>
  );
}
