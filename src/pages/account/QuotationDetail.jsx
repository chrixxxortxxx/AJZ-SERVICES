import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText, CreditCard, MessageCircle, Star } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge, PaymentBadge, FormError, Spinner } from '../../components/common/States';
import { FileDropzone } from '../../components/common/Files';
import { TrackingBar, HistoryList, SpecList, AttachmentGrid } from '../../components/quotation/QuotationParts';
import ProofPanel from '../../components/quotation/ProofPanel';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { getQuotationFull, paidTotal, addAttachments } from '../../services/quotations';
import { supabase, unwrap } from '../../lib/supabase';
import { uploadFile, removeFiles, validateFiles } from '../../lib/files';
import { FILE_RULES, PAYMENT_METHODS, PAYMENT_KINDS } from '../../lib/constants';
import { date, dateTime, money } from '../../lib/format';

function QuoteBox({ q, reload }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const awaiting = ['quotation_prepared', 'awaiting_customer_approval'].includes(q.status) && q.quoted_amount !== null;
  const canCancel = ['pending_review', 'under_review', 'awaiting_customer_info', 'quotation_prepared', 'awaiting_customer_approval'].includes(q.status);

  const update = async (patch, ok) => {
    setBusy(true);
    setError('');
    try {
      unwrap(await supabase.from('quotations').update(patch).eq('id', q.id));
      toast(ok);
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const lines = Array.isArray(q.quote_breakdown) ? q.quote_breakdown : [];
  return (
    <section className="card">
      <div className="row-between">
        <h2>Quotation</h2>
        <StatusBadge status={q.status} />
      </div>
      {q.quoted_amount === null ? (
        <p className="muted small">We're preparing your quotation. You'll get a notification when it's ready.</p>
      ) : (
        <>
          {lines.map((l, i) => (
            <div key={i} className="line"><span className="muted">{l.description}{l.qty > 1 ? ` × ${l.qty}` : ''}</span><span>{money(Number(l.unit_price) * Number(l.qty || 1))}</span></div>
          ))}
          <div className="line" style={{ borderTop: lines.length ? '1px solid var(--border)' : 0, paddingTop: lines.length ? 12 : 0, fontWeight: 800, fontSize: 20 }}>
            <span>Total</span><span>{money(q.quoted_amount)}</span>
          </div>
          {q.valid_until && <span className="muted xs">Valid until {date(q.valid_until)}</span>}
          {q.admin_response && <p className="muted small" style={{ whiteSpace: 'pre-wrap' }}>{q.admin_response}</p>}
          <Link className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} to={`/account/quotations/${q.id}/document`}><FileText size={16} aria-hidden /> View / print quotation</Link>
        </>
      )}
      {awaiting && (
        <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <label className="field">Reason, if declining<input value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Over budget, can we use a smaller size?" /></label>
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => update({ status: 'approved' }, 'Quotation approved. You can now pay the down payment.')}>Approve quotation</button>
            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => (reason.trim() ? update({ status: 'under_review', decline_reason: reason.trim() }, 'Sent. AJZ will revise the quotation.') : setError('Tell us why so we can revise the quotation.'))}
            >
              Decline
            </button>
          </div>
        </div>
      )}
      {['approved', 'in_production', 'ready_for_pickup', 'for_installation'].includes(q.status) && (
        <Link className="btn" to={`/account/payments/new?quotation=${q.id}`}><CreditCard size={18} aria-hidden /> Make a payment</Link>
      )}
      <FormError>{error}</FormError>
      {canCancel && !awaiting && (
        <button className="link-btn small" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} disabled={busy} onClick={() => window.confirm('Cancel this request?') && update({ status: 'cancelled' }, 'Request cancelled.')}>
          Cancel this request
        </button>
      )}
    </section>
  );
}

function ReviewBox({ q, reload }) {
  const { user } = useAuth();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (q.review) {
    return (
      <section className="card">
        <h2>Your review</h2>
        <p className="muted small">{q.review.status === 'approved' ? 'Published on the website. Thank you!' : 'Thanks! It will appear on the website after AJZ approves it.'}</p>
      </section>
    );
  }

  const submit = async () => {
    if (!rating) return setError('Choose a star rating.');
    if (!body.trim()) return setError('Write a few words about your experience.');
    setBusy(true);
    setError('');
    let up = null;
    try {
      if (photo[0]) {
        const v = validateFiles(photo, FILE_RULES.review);
        if (!v.ok) throw new Error(v.error);
        up = await uploadFile('review-photos', `${user.id}/${q.id}`, photo[0]);
      }
      unwrap(await supabase.from('reviews').insert({ quotation_id: q.id, customer_id: user.id, rating, body: body.trim(), photo_path: up?.path || null }));
      toast('Review sent for approval. Thank you!');
      await reload();
    } catch (e) {
      if (up) await removeFiles('review-photos', [up.path]);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" style={{ borderColor: 'var(--red)' }}>
      <h2>How did we do?</h2>
      <p className="muted small">Reviews appear on the website after AJZ approves them. Only customers with completed orders can leave one.</p>
      <div className="stars" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className="star-btn" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)}>
            <Star size={28} fill={n <= rating ? 'var(--red)' : 'none'} aria-hidden />
          </button>
        ))}
      </div>
      <label className="field">Your review<textarea rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What did you like about the sign and the service?" /></label>
      <FileDropzone rule={FILE_RULES.review} files={photo} onChange={setPhoto} label="Add a photo of your installed sign (optional)" />
      <FormError>{error}</FormError>
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={submit}>{busy ? 'Sending…' : 'Submit review'}</button>
    </section>
  );
}

function AddFiles({ q, reload }) {
  const toast = useToast();
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (['completed', 'cancelled', 'rejected'].includes(q.status)) return null;
  return (
    <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
      <FileDropzone rule={{ ...FILE_RULES.quotation, maxFiles: FILE_RULES.quotation.maxFiles }} files={files} onChange={setFiles} label="Add more files" />
      {files.length > 0 && (
        <button
          className="btn btn-sm"
          style={{ alignSelf: 'flex-start' }}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await addAttachments(q, files);
              setFiles([]);
              toast('Files added.');
              await reload();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Spinner size={16} /> : null} Upload {files.length} file{files.length > 1 ? 's' : ''}
        </button>
      )}
      <FormError>{error}</FormError>
    </div>
  );
}

export default function QuotationDetail() {
  const { id } = useParams();
  const state = useAsync(() => getQuotationFull(id), [id]);

  return (
    <AsyncView state={state} empty={(d) => !d} emptyTitle="Quotation not found">
      {(q) => (
        <>
          <Seo title={q.reference_number} noindex />
          <div className="page-title">
            <div>
              <div className="muted small">{q.reference_number} · submitted {date(q.created_at)}</div>
              <h1>{q.project_title}</h1>
            </div>
            <div className="row">
              <Link className="btn btn-ghost" to={`/account/messages?quotation=${q.id}`}><MessageCircle size={18} aria-hidden /> Message AJZ</Link>
            </div>
          </div>

          <TrackingBar quotation={q} />

          <div className="split">
            <div className="main-col">
              <ProofPanel quotation={q} proofs={q.proofs} onChange={state.reload} mode="customer" />
              <section className="card">
                <h2>Project specifications</h2>
                <SpecList q={q} />
              </section>
              <section className="card">
                <h2>Your files</h2>
                <AttachmentGrid attachments={q.attachments} />
                <AddFiles q={q} reload={state.reload} />
              </section>
              {q.status === 'completed' && <ReviewBox q={q} reload={state.reload} />}
            </div>
            <div className="side-col">
              <QuoteBox q={q} reload={state.reload} />
              {q.payments.length > 0 && (
                <section className="card">
                  <h2>Payments</h2>
                  {q.payments.map((p) => (
                    <div key={p.id} className="stack-sm small" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                      <div className="row-between"><strong>{p.payment_number}</strong><PaymentBadge status={p.status} /></div>
                      <span className="muted">{PAYMENT_KINDS[p.kind]} · {PAYMENT_METHODS[p.method]} · {money(p.amount)}</span>
                      {p.status === 'rejected' && p.admin_note && <span style={{ color: 'var(--danger-text)' }}>{p.admin_note}</span>}
                    </div>
                  ))}
                  <div className="line"><span className="muted">Verified so far</span><strong>{money(paidTotal(q))}</strong></div>
                  {q.quoted_amount !== null && <div className="line"><span className="muted">Balance</span><strong>{money(Math.max(0, Number(q.quoted_amount) - paidTotal(q)))}</strong></div>}
                </section>
              )}
              {q.installations.length > 0 && (
                <section className="card">
                  <h2>Schedule</h2>
                  {q.installations.filter((i) => i.status !== 'cancelled').map((i) => (
                    <div key={i.id} className="small">
                      <strong>{i.type === 'site_visit' ? 'Site visit' : 'Installation'}</strong> · {dateTime(i.scheduled_at)}
                      {i.location && <div className="muted">{i.location}</div>}
                    </div>
                  ))}
                </section>
              )}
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
