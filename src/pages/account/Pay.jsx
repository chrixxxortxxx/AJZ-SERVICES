import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, FormError, FieldError, Spinner } from '../../components/common/States';
import { FileDropzone } from '../../components/common/Files';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { submitPayment } from '../../services/payments';
import { FILE_RULES } from '../../lib/constants';
import { money, orPlaceholder } from '../../lib/format';

const METHODS = [
  { value: 'gcash', label: 'GCash', sub: 'Send to our GCash, then upload the receipt' },
  { value: 'maya', label: 'Maya', sub: 'Send to our Maya, then upload the receipt' },
  { value: 'bank_transfer', label: 'Bank transfer', sub: 'InstaPay or PESONet, then upload the receipt' },
];

function Choice({ checked, onChange, label, sub, name, value }) {
  return (
    <label className="card card-tight" style={{ cursor: 'pointer', borderColor: checked ? 'var(--red)' : 'var(--border)', flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} style={{ accentColor: 'var(--red)', width: 18, height: 18, marginTop: 3 }} />
      <span><strong style={{ display: 'block' }}>{label}</strong><span className="muted small">{sub}</span></span>
    </label>
  );
}

export default function Pay() {
  const { user } = useAuth();
  const { s } = useSettings();
  const [params] = useSearchParams();
  const qid = params.get('quotation');
  const state = useAsync(async () => {
    let q = supabase.from('quotations').select('id, customer_id, reference_number, project_title, status, quoted_amount, payments(amount, status)').eq('customer_id', user.id).in('status', ['approved', 'in_production', 'ready_for_pickup', 'for_installation']);
    if (qid) q = q.eq('id', qid);
    return unwrap(await q);
  }, [user.id, qid]);

  const [sel, setSel] = useState(null);
  const [kind, setKind] = useState('down_payment');
  const [method, setMethod] = useState('gcash');
  const [amount, setAmount] = useState('');
  const [ref, setRef] = useState('');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [receipt, setReceipt] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const dp = Number(s('down_payment_percent')) || null;
  const accounts = { gcash: s('gcash', {}), maya: s('maya', {}), bank_transfer: s('bank', {}) };
  const acct = accounts[method] || {};

  const quote = useMemo(() => (state.data ? state.data.find((q) => q.id === sel) || state.data[0] : null), [state.data, sel]);
  const paid = quote ? quote.payments.filter((p) => p.status === 'verified').reduce((a, p) => a + Number(p.amount), 0) : 0;
  const balance = quote ? Math.max(0, Number(quote.quoted_amount || 0) - paid) : 0;
  const suggested = kind === 'down_payment' && dp ? Math.round(Number(quote?.quoted_amount || 0) * dp) / 100 : balance;

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    const amt = Number(amount || suggested);
    if (!(amt > 0)) v.amount = 'Enter the amount you paid.';
    else if (amt > balance + 0.01 && balance > 0) v.amount = `This is more than the balance of ${money(balance)}.`;
    if (ref.trim().length < 4) v.ref = 'Enter the reference number from your receipt.';
    if (!receipt[0]) v.receipt = 'Upload a screenshot or photo of your receipt.';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setError('');
    try {
      const p = await submitPayment({ quotation: quote, method, kind, amount: amt, referenceNo: ref, paidOn, receipt: receipt[0] });
      setDone(p);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Seo title="Pay for your order" noindex />
      <div className="page-title"><h1>Pay for your order</h1></div>
      <AsyncView state={state} emptyTitle="Nothing to pay right now" emptyText="Payments open after you approve a quotation.">
        {(quotes) =>
          done ? (
            <div className="card" style={{ maxWidth: 720, borderColor: 'var(--red)' }} role="status">
              <CircleCheck size={36} color="var(--red)" aria-hidden />
              <h2 style={{ fontSize: 26 }}>Payment submitted</h2>
              <div className="row" style={{ gap: 32 }}>
                <div><div className="muted small">Payment no.</div><div style={{ fontSize: 20, fontWeight: 800 }}>{done.payment_number}</div></div>
                <div><div className="muted small">For quotation</div><div style={{ fontSize: 20, fontWeight: 700 }}>{quote.reference_number}</div></div>
              </div>
              <p className="muted">AJZ will check your receipt and you'll get a notification once it's verified. Keep the payment number in case you need to ask about it.</p>
              <div className="row"><Link className="btn" to="/account/payments">Back to payments</Link><Link className="btn btn-ghost" to={`/account/quotations/${quote.id}`}>View order</Link></div>
            </div>
          ) : (
            <form className="split" onSubmit={submit} noValidate>
              <div className="main-col">
                {quotes.length > 1 && (
                  <label className="field">Order
                    <select value={quote.id} onChange={(e) => setSel(e.target.value)}>
                      {quotes.map((q) => <option key={q.id} value={q.id}>{q.reference_number} · {q.project_title}</option>)}
                    </select>
                  </label>
                )}
                <fieldset className="card" style={{ margin: 0 }}>
                  <legend className="sr-only">Amount</legend>
                  <h2>1. How much are you paying?</h2>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <Choice name="kind" value="down_payment" checked={kind === 'down_payment'} onChange={() => setKind('down_payment')} label="Down payment" sub={dp ? `${dp}% of the total: ${money(Number(quote.quoted_amount) * dp / 100)}` : 'Amount agreed with AJZ'} />
                    <Choice name="kind" value={paid > 0 ? 'balance' : 'full_payment'} checked={kind !== 'down_payment'} onChange={() => setKind(paid > 0 ? 'balance' : 'full_payment')} label={paid > 0 ? 'Balance' : 'Full payment'} sub={`${money(balance)}`} />
                  </div>
                </fieldset>
                <fieldset className="card" style={{ margin: 0 }}>
                  <legend className="sr-only">Method</legend>
                  <h2>2. Choose a payment method</h2>
                  <div className="grid-3" style={{ gap: 10 }}>
                    {METHODS.map((m) => <Choice key={m.value} name="method" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} label={m.label} sub={m.sub} />)}
                  </div>
                </fieldset>
                <section className="card">
                  <h2>3. Send the payment, then upload your receipt</h2>
                  <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
                    <div style={{ width: 170, height: 170, flex: 'none', border: '1px dashed var(--border)', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 8 }}>
                      {acct.qr_url ? <img src={acct.qr_url} alt={`${METHODS.find((m) => m.value === method).label} QR code`} style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }} /> : <span className="muted xs">QR code not set yet</span>}
                    </div>
                    <div className="grow stack-sm">
                      {method === 'bank_transfer' && <div className="line"><span className="muted">Bank</span><strong>{orPlaceholder(acct.bank, 'Bank')}</strong></div>}
                      <div className="line"><span className="muted">Account name</span><strong>{orPlaceholder(acct.name, 'Account name')}</strong></div>
                      <div className="line"><span className="muted">Account number</span><strong>{orPlaceholder(acct.number, 'Account number')}</strong></div>
                      <div className="line"><span className="muted">Amount</span><strong className="red">{money(Number(amount) || suggested)}</strong></div>
                      <p className="muted xs">Put <strong style={{ color: 'var(--white)' }}>{quote.reference_number}</strong> in the message or notes so we can match your payment.</p>
                    </div>
                  </div>
                  <div className="form-grid">
                    <label className="field">Amount paid (₱)<input type="number" min="1" step="0.01" inputMode="decimal" placeholder={suggested ? suggested.toFixed(2) : '0.00'} value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={errors.amount ? 'true' : undefined} /><FieldError>{errors.amount}</FieldError></label>
                    <label className="field">Reference number<input maxLength={80} placeholder="From your GCash or bank receipt" value={ref} onChange={(e) => setRef(e.target.value)} aria-invalid={errors.ref ? 'true' : undefined} /><FieldError>{errors.ref}</FieldError></label>
                    <label className="field">Date paid<input type="date" value={paidOn} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setPaidOn(e.target.value)} /></label>
                  </div>
                  <FileDropzone rule={FILE_RULES.receipt} files={receipt} onChange={setReceipt} label="Upload your receipt" hint="Screenshot or photo · JPG, PNG or PDF · up to 10 MB" />
                  <FieldError>{errors.receipt}</FieldError>
                </section>
              </div>
              <aside className="side-col">
                <div className="card">
                  <h2>Order summary</h2>
                  <div className="small muted">{quote.reference_number} · {quote.project_title}</div>
                  <div className="line"><span className="muted">Quotation total</span><span>{money(quote.quoted_amount)}</span></div>
                  <div className="line"><span className="muted">Verified paid</span><span>{money(paid)}</span></div>
                  <div className="line bold" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}><span>Paying now</span><span className="red">{money(Number(amount) || suggested)}</span></div>
                  <FormError>{error}</FormError>
                  <button className="btn btn-block" disabled={busy}>{busy ? <><Spinner size={18} /> Submitting…</> : 'Submit payment for checking'}</button>
                  <p className="muted xs">AJZ verifies every payment against the GCash, Maya or bank app before production starts.</p>
                </div>
              </aside>
            </form>
          )
        }
      </AsyncView>
    </>
  );
}
