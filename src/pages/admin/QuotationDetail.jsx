import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText, Plus, Trash2, CreditCard } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge, PaymentBadge, FormError } from '../../components/common/States';
import { HistoryList, SpecList, AttachmentGrid } from '../../components/quotation/QuotationParts';
import ProofPanel from '../../components/quotation/ProofPanel';
import ChatThread from '../../components/chat/ChatThread';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getQuotationFull, paidTotal } from '../../services/quotations';
import { supabase, unwrap } from '../../lib/supabase';
import { QUOTATION_STATUSES, PAYMENT_METHODS, PAYMENT_KINDS } from '../../lib/constants';
import { date, dateTime, money } from '../../lib/format';

function PricingBox({ q, reload, team }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [lines, setLines] = useState([]);
  const [f, setF] = useState({});
  const [status, setStatus] = useState(q.status);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLines(Array.isArray(q.quote_breakdown) && q.quote_breakdown.length ? q.quote_breakdown : [{ description: `${q.product_name}`, qty: q.quantity, unit_price: '' }]);
    setF({ admin_response: q.admin_response || '', valid_until: q.valid_until || '', expected_completion: q.expected_completion || '', assigned_to: q.assigned_to || '' });
    setStatus(q.status);
  }, [q]);

  const total = lines.reduce((s, l) => s + (Number(l.unit_price) || 0) * (Number(l.qty) || 1), 0);
  const setLine = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const save = async (nextStatus = status, rem = remarks) => {
    setBusy(true);
    setError('');
    try {
      const patch = {
        admin_response: f.admin_response.trim() || null,
        expected_completion: f.expected_completion || null,
        assigned_to: f.assigned_to || null,
      };
      if (isAdmin) {
        const clean = lines.filter((l) => l.description.trim()).map((l) => ({ description: l.description.trim(), qty: Number(l.qty) || 1, unit_price: Number(l.unit_price) || 0 }));
        if (clean.some((l) => l.unit_price < 0)) throw new Error('Prices cannot be negative.');
        patch.quote_breakdown = clean;
        patch.quoted_amount = clean.length ? clean.reduce((s, l) => s + l.unit_price * l.qty, 0) : null;
        patch.valid_until = f.valid_until || null;
      }
      if (['quotation_prepared', 'awaiting_customer_approval'].includes(nextStatus) && (isAdmin ? patch.quoted_amount === null || patch.quoted_amount === 0 : q.quoted_amount === null)) {
        throw new Error('Enter the price before sending the quotation.');
      }
      if (nextStatus === 'rejected' && !rem.trim()) throw new Error('Add a remark explaining why the request is rejected.');
      unwrap(await supabase.from('quotations').update(patch).eq('id', q.id));
      if (nextStatus !== q.status) unwrap(await supabase.rpc('set_quotation_status', { p_quotation: q.id, p_status: nextStatus, p_remarks: rem.trim() || null }));
      setRemarks('');
      toast(nextStatus !== q.status ? 'Saved. The customer has been notified.' : 'Saved.');
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" style={{ borderColor: 'var(--red)' }}>
      <h2>Prepare quotation</h2>
      {isAdmin ? (
        <div className="stack-sm">
          {lines.map((l, i) => (
            <div key={i} className="quote-line">
              <label className="field" style={{ gridColumn: '1 / -1' }}>Item {i + 1}<input value={l.description} maxLength={200} onChange={(e) => setLine(i, 'description', e.target.value)} /></label>
              <label className="field">Qty<input type="number" min="1" inputMode="numeric" value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} /></label>
              <label className="field">Unit price (₱)<input type="number" min="0" step="0.01" inputMode="decimal" value={l.unit_price} onChange={(e) => setLine(i, 'unit_price', e.target.value)} /></label>
              <button type="button" className="icon-btn" style={{ alignSelf: 'end' }} aria-label={`Remove item ${i + 1}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" className="link-btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setLines((ls) => [...ls, { description: '', qty: 1, unit_price: '' }])}><Plus size={14} aria-hidden /> Add line</button>
          <div className="line bold" style={{ fontSize: 18 }}><span>Total</span><span>{money(total)}</span></div>
          <label className="field">Valid until <span className="opt">Optional</span><input type="date" value={f.valid_until || ''} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></label>
        </div>
      ) : (
        <div className="line"><span className="muted">Quoted amount (set by the owner)</span><strong>{money(q.quoted_amount)}</strong></div>
      )}
      <label className="field">Response to customer<textarea rows={3} value={f.admin_response || ''} onChange={(e) => setF({ ...f, admin_response: e.target.value })} placeholder="What's included, lead time, notes" /></label>
      <div className="form-grid">
        <label className="field">Expected completion<input type="date" value={f.expected_completion || ''} onChange={(e) => setF({ ...f, expected_completion: e.target.value })} /></label>
        <label className="field">Assigned to
          <select value={f.assigned_to || ''} onChange={(e) => setF({ ...f, assigned_to: e.target.value })}>
            <option value="">Unassigned</option>
            {team.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
          </select>
        </label>
      </div>
      <label className="field">Status
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {QUOTATION_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      <label className="field">Remarks for history <span className="opt">{status === 'rejected' ? 'Required' : 'Optional'}</span><input value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} /></label>
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : status !== q.status ? 'Save and notify customer' : 'Save'}</button>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save('awaiting_customer_info', remarks || 'Please send more information')}>Request info</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save('awaiting_customer_approval', remarks || 'Quotation ready')}>Send quotation</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save('completed', remarks || 'Order completed')}>Mark completed</button>
        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => save('rejected', remarks)}>Reject</button>
      </div>
    </section>
  );
}

function ScheduleBox({ q, reload, team }) {
  const toast = useToast();
  const [f, setF] = useState({ type: 'installation', when: '', location: q.project_location || '', installer_id: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const add = async () => {
    if (!f.when) return setError('Choose a date and time.');
    setBusy(true);
    setError('');
    try {
      unwrap(await supabase.from('installations').insert({ quotation_id: q.id, type: f.type, scheduled_at: new Date(f.when).toISOString(), location: f.location || null, installer_id: f.installer_id || null, notes: f.notes || null }));
      toast('Scheduled. The customer has been notified.');
      setF({ ...f, when: '', notes: '' });
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card">
      <h2>Site visits &amp; installation</h2>
      {q.installations.map((i) => (
        <div key={i.id} className="small row-between">
          <span><strong>{i.type === 'site_visit' ? 'Site visit' : 'Installation'}</strong> · {dateTime(i.scheduled_at)}{i.location ? ` · ${i.location}` : ''}</span>
          <span className="badge">{i.status}</span>
        </div>
      ))}
      <div className="form-grid">
        <label className="field">Type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="installation">Installation</option><option value="site_visit">Site visit</option></select></label>
        <label className="field">Date and time<input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></label>
        <label className="field">Installer<select value={f.installer_id} onChange={(e) => setF({ ...f, installer_id: e.target.value })}><option value="">Not set</option>{team.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}</select></label>
        <label className="field">Location<input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></label>
      </div>
      <FormError>{error}</FormError>
      <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={add}>Schedule and notify</button>
    </section>
  );
}

export default function QuotationDetail() {
  const { id } = useParams();
  const state = useAsync(async () => {
    const [q, team] = await Promise.all([getQuotationFull(id), supabase.from('profiles').select('id, full_name, email, role').in('role', ['admin', 'staff', 'installer']).order('full_name')]);
    return q ? { ...q, team: unwrap(team) } : null;
  }, [id]);

  return (
    <AsyncView state={state} empty={(d) => !d} emptyTitle="Quotation not found">
      {(q) => (
        <>
          <Seo title={q.reference_number} noindex />
          <div className="page-title">
            <div>
              <div className="muted small">{q.reference_number} · submitted {dateTime(q.created_at)}</div>
              <h1>{q.project_title}</h1>
            </div>
            <div className="row">
              <StatusBadge status={q.status} />
              <Link className="btn btn-ghost" to={`/admin/quotations/${q.id}/document`}><FileText size={18} aria-hidden /> Quotation PDF</Link>
            </div>
          </div>
          {q.decline_reason && q.status === 'under_review' && <div className="alert alert-info">Customer declined the last quotation: “{q.decline_reason}”</div>}
          <div className="split">
            <div className="main-col">
              <section className="card">
                <h2>Customer</h2>
                <dl className="kv" style={{ margin: 0 }}>
                  <div><dt>Name</dt><dd>{q.customer_name}</dd></div>
                  <div><dt>Business</dt><dd>{q.business_name || '—'}</dd></div>
                  <div><dt>Email</dt><dd><a href={`mailto:${q.customer_email}`}>{q.customer_email}</a></dd></div>
                  <div><dt>Contact number</dt><dd><a href={`tel:${q.customer_phone}`}>{q.customer_phone}</a></dd></div>
                </dl>
              </section>
              <section className="card">
                <h2>Project specifications</h2>
                <SpecList q={q} />
              </section>
              <section className="card">
                <h2>Attachments</h2>
                <p className="muted xs">Private files, opened through short-lived links. CorelDRAW files download to open in CorelDRAW.</p>
                <AttachmentGrid attachments={q.attachments} />
              </section>
              <ProofPanel quotation={q} proofs={q.proofs} onChange={state.reload} mode="staff" />
              <ChatThread customerId={q.customer_id} quotationId={q.id} customerName={q.customer_name} title={`Messages with ${q.customer_name}`} subtitle={q.reference_number} />
            </div>
            <div className="side-col">
              <PricingBox q={q} reload={state.reload} team={q.team} />
              <section className="card">
                <div className="row-between"><h2>Payments</h2><Link className="small" to={`/admin/payments?quotation=${q.id}`}><CreditCard size={14} aria-hidden /> Manage</Link></div>
                {q.payments.length === 0 ? <p className="muted small">No payments yet.</p> : q.payments.map((p) => (
                  <div key={p.id} className="small row-between">
                    <span>{p.payment_number}<div className="muted xs">{PAYMENT_KINDS[p.kind]} · {PAYMENT_METHODS[p.method]} · {date(p.paid_on || p.created_at)}</div></span>
                    <span className="stack-sm" style={{ alignItems: 'flex-end' }}>{money(p.amount)}<PaymentBadge status={p.status} /></span>
                  </div>
                ))}
                <div className="line"><span className="muted">Verified paid</span><strong>{money(paidTotal(q))}</strong></div>
                {q.quoted_amount !== null && <div className="line"><span className="muted">Balance</span><strong className="red">{money(Math.max(0, Number(q.quoted_amount) - paidTotal(q)))}</strong></div>}
              </section>
              <ScheduleBox q={q} reload={state.reload} team={q.team} />
              <section className="card">
                <h2>Status history</h2>
                <HistoryList history={q.history} />
              </section>
            </div>
          </div>
        </>
      )}
    </AsyncView>
  );
}
