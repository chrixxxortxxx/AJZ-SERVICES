import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Modal from '../../components/common/Modal';
import { AsyncView, PaymentBadge, FormError, EmptyState } from '../../components/common/States';
import { AttachmentCard } from '../../components/common/Files';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { PAYMENT_METHODS, PAYMENT_KINDS, PAYMENT_STATUS } from '../../lib/constants';
import { date, money } from '../../lib/format';

function CashModal({ onClose, onSaved }) {
  const toast = useToast();
  const quotes = useAsync(async () => unwrap(await supabase.from('quotations').select('id, customer_id, reference_number, project_title, customer_name').in('status', ['approved', 'in_production', 'ready_for_pickup', 'for_installation']).order('created_at', { ascending: false })), []);
  const [f, setF] = useState({ quotation_id: '', kind: 'down_payment', amount: '', or: '', paid_on: new Date().toISOString().slice(0, 10) });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.quotation_id) return setError('Choose the order.');
    if (!(Number(f.amount) > 0)) return setError('Enter the amount received.');
    setBusy(true);
    setError('');
    try {
      unwrap(await supabase.from('payments').insert({ quotation_id: f.quotation_id, customer_id: quotes.data.find((x) => x.id === f.quotation_id).customer_id, method: 'cash', kind: f.kind, amount: Number(f.amount), paid_on: f.paid_on, official_receipt_no: f.or || null, status: 'verified' }));
      toast('Cash payment recorded.');
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Record cash payment" onClose={onClose}>
      <label className="field">Order
        <select value={f.quotation_id} onChange={(e) => setF({ ...f, quotation_id: e.target.value })}>
          <option value="">Choose an approved order</option>
          {(quotes.data || []).map((q) => <option key={q.id} value={q.id}>{q.reference_number} · {q.customer_name} · {q.project_title}</option>)}
        </select>
      </label>
      <div className="form-grid">
        <label className="field">Type<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(PAYMENT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field">Amount received (₱)<input type="number" min="1" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label className="field">Date<input type="date" value={f.paid_on} onChange={(e) => setF({ ...f, paid_on: e.target.value })} /></label>
        <label className="field">Official receipt no. <span className="opt">Optional</span><input value={f.or} onChange={(e) => setF({ ...f, or: e.target.value })} /></label>
      </div>
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save payment'}</button>
    </Modal>
  );
}

export default function Payments() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('submitted');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cash, setCash] = useState(false);
  const selected = params.get('payment');
  const onlyQuote = params.get('quotation');

  const state = useAsync(async () => {
    let query = supabase.from('payments').select('*, quotation:quotations(id, reference_number, project_title, customer_name, quoted_amount)').order('created_at', { ascending: false }).limit(500);
    if (onlyQuote) query = query.eq('quotation_id', onlyQuote);
    return unwrap(await query);
  }, [onlyQuote]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/\s+/g, '');
    return (state.data || []).filter((p) => (tab === 'all' || p.status === tab) && (!t || `${p.payment_number}${p.quotation?.reference_number}${p.quotation?.customer_name}${p.reference_no || ''}${p.quotation?.project_title}`.toLowerCase().replace(/\s+/g, '').includes(t)));
  }, [state.data, q, tab]);
  const cur = (state.data || []).find((p) => p.id === selected) || rows[0];
  const toVerify = (state.data || []).filter((p) => p.status === 'submitted').length;

  const decide = async (status) => {
    if (status === 'rejected' && !note.trim()) return setError('Add a note so the customer knows what to fix.');
    setBusy(true);
    setError('');
    try {
      unwrap(await supabase.from('payments').update({ status, admin_note: note.trim() || null }).eq('id', cur.id));
      toast(status === 'verified' ? 'Payment verified. The customer has been notified.' : 'Payment rejected. The customer has been notified.');
      setNote('');
      await state.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Seo title="Payments" noindex />
      <div className="page-title">
        <div><div className="muted small">Check receipts against the GCash, Maya or bank app before production starts.</div><h1>Payments</h1></div>
        {isAdmin && <button className="btn btn-ghost" onClick={() => setCash(true)}>Record cash payment</button>}
      </div>
      {onlyQuote && <div className="alert alert-info">Showing payments for one quotation. <button className="link-btn" onClick={() => setParams({})}>Show all</button></div>}
      <div className="kpis">
        <div className={`kpi ${toVerify ? 'accent' : ''}`}><div className="kpi-label">To verify</div><div className="kpi-value">{toVerify}</div></div>
        <div className="kpi"><div className="kpi-label">Verified (shown)</div><div className="kpi-value">{(state.data || []).filter((p) => p.status === 'verified').length}</div></div>
        <div className="kpi"><div className="kpi-label">Verified amount (shown)</div><div className="kpi-value" style={{ fontSize: 24 }}>{money((state.data || []).filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0))}</div></div>
      </div>
      <AsyncView state={state} empty={() => false}>
        {() => (
          <div className="split-panes">
            <div className="pane-list">
              <div className="stack-sm" style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
                <label className="search"><Search size={16} color="var(--muted)" aria-hidden /><span className="sr-only">Search payments</span><input type="search" placeholder="Payment no., quotation, customer, GCash/bank ref" value={q} onChange={(e) => setQ(e.target.value)} /></label>
                <div className="seg" role="group" aria-label="Filter by status">
                  {[['all', 'All'], ...Object.entries(PAYMENT_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
                </div>
              </div>
              <div className="muted small" style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>{rows.length} of {(state.data || []).length} payments</div>
              {rows.length === 0 && <p className="muted small" style={{ padding: 16 }}>No payments match.</p>}
              {rows.map((p) => (
                <button key={p.id} className="conv" aria-current={cur?.id === p.id} onClick={() => { setParams({ ...(onlyQuote ? { quotation: onlyQuote } : {}), payment: p.id }); setNote(''); setError(''); }} style={{ justifyContent: 'space-between' }}>
                  <span className="grow">
                    <span style={{ display: 'block', fontWeight: 700 }}>{p.quotation?.customer_name}</span>
                    <span className="red xs bold" style={{ display: 'block' }}>{p.payment_number}</span>
                    <span className="muted xs">{p.quotation?.reference_number} · {PAYMENT_METHODS[p.method]}</span>
                  </span>
                  <span className="stack-sm" style={{ alignItems: 'flex-end', flex: 'none' }}><strong>{money(p.amount)}</strong><PaymentBadge status={p.status} /></span>
                </button>
              ))}
            </div>
            <div className="pane-detail" style={{ padding: 24, gap: 18 }}>
              {!cur ? <EmptyState title="No payment selected" /> : (
                <>
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <div className="label">Payment {cur.payment_number}</div>
                      <h2 style={{ fontSize: 24, marginTop: 6 }}>{cur.quotation?.customer_name}</h2>
                      <div className="muted small">For quotation <Link to={`/admin/quotations/${cur.quotation_id}`}>{cur.quotation?.reference_number}</Link> · {cur.quotation?.project_title}</div>
                    </div>
                    <PaymentBadge status={cur.status} />
                  </div>
                  <div className="row" style={{ alignItems: 'flex-start', gap: 24 }}>
                    <div style={{ width: 260 }}>
                      {cur.receipt_path ? <AttachmentCard bucket="payment-receipts" path={cur.receipt_path} name="Receipt" type={/\.pdf$/i.test(cur.receipt_path) ? 'application/pdf' : 'image/jpeg'} /> : <div className="muted small">{cur.method === 'cash' ? 'Cash payment recorded at the shop.' : 'No receipt uploaded.'}</div>}
                    </div>
                    <div className="grow stack-sm">
                      <div className="line"><span className="muted">Method</span><span>{PAYMENT_METHODS[cur.method]}</span></div>
                      <div className="line"><span className="muted">Type</span><span>{PAYMENT_KINDS[cur.kind]}</span></div>
                      <div className="line"><span className="muted">Amount claimed</span><strong>{money(cur.amount)}</strong></div>
                      <div className="line"><span className="muted">{PAYMENT_METHODS[cur.method]} ref no.</span><span>{cur.reference_no || '—'}</span></div>
                      <div className="line"><span className="muted">Date paid</span><span>{date(cur.paid_on)}</span></div>
                      {cur.official_receipt_no && <div className="line"><span className="muted">Official receipt</span><span>{cur.official_receipt_no}</span></div>}
                      <div className="line"><span className="muted">Quotation total</span><span>{money(cur.quotation?.quoted_amount)}</span></div>
                      {cur.admin_note && <div className="small" style={{ color: cur.status === 'rejected' ? 'var(--danger-text)' : 'var(--muted)' }}>Note: {cur.admin_note}</div>}
                    </div>
                  </div>
                  {cur.status === 'submitted' && isAdmin && (
                    <>
                      <label className="field">Note to customer <span className="opt">Required when rejecting</span><input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Reference number not found, please re-upload" /></label>
                      <FormError>{error}</FormError>
                      <div className="row">
                        <button className="btn" disabled={busy} onClick={() => decide('verified')}>Verify payment</button>
                        <button className="btn btn-ghost" disabled={busy} onClick={() => decide('rejected')}>Reject</button>
                      </div>
                      <p className="muted xs">Verifying the first payment on an approved order moves it to In Production and notifies the customer.</p>
                    </>
                  )}
                  {cur.status === 'submitted' && !isAdmin && <p className="muted small">Only the owner can verify payments.</p>}
                </>
              )}
            </div>
          </div>
        )}
      </AsyncView>
      {cash && <CashModal onClose={() => setCash(false)} onSaved={state.reload} />}
    </>
  );
}
