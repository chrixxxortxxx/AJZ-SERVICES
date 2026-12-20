import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { supabase, unwrap } from '../../lib/supabase';
import { uploadFile, removeFiles, validateFiles, isImageFile, isPdf } from '../../lib/files';
import { FILE_RULES } from '../../lib/constants';
import { date, dateTime } from '../../lib/format';
import { useSignedUrl } from '../../hooks/useSignedUrl';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Spinner, FormError } from '../common/States';

const STATUS_TEXT = { sent: 'Waiting for customer', approved: 'Approved', changes_requested: 'Changes requested' };

function ProofPreview({ proof }) {
  const url = useSignedUrl('proofs', proof.file_path, 1800);
  const meta = { file_name: proof.file_name, file_type: proof.file_type };
  if (!url) return <div style={{ aspectRatio: '16 / 9', background: 'var(--black)', border: '1px solid var(--border)' }} />;
  if (isImageFile(meta)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', background: 'var(--black)', border: '1px solid var(--border)' }}>
        <img src={url} alt={`Proof version ${proof.version}`} style={{ width: '100%', maxHeight: 520, objectFit: 'contain' }} />
      </a>
    );
  }
  if (isPdf(meta)) {
    return (
      <div className="stack-sm">
        <iframe title={`Proof version ${proof.version}`} src={url} style={{ width: '100%', height: 520, border: '1px solid var(--border)', background: '#fff' }} />
        <a className="link-btn small" href={url} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>
      </div>
    );
  }
  return <a className="btn btn-ghost" href={url}>Download {proof.file_name}</a>;
}

/**
 * Design proofs. Staff upload versions (PDF exported from CorelDRAW, or an image);
 * the customer approves the latest version or requests changes. Comments on each version.
 */
export default function ProofPanel({ quotation, proofs, onChange, mode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [sel, setSel] = useState(proofs.length - 1);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  useEffect(() => setSel(proofs.length - 1), [proofs.length]);

  const p = proofs[sel];
  const isLatest = sel === proofs.length - 1;
  const canDecide = mode === 'customer' && p && isLatest && p.status === 'sent';

  const act = async (fn, ok) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      if (ok) toast(ok);
      await onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const addComment = () =>
    act(async () => {
      if (!comment.trim()) throw new Error('Write a comment first.');
      unwrap(await supabase.from('proof_comments').insert({ proof_id: p.id, author_id: user.id, body: comment.trim() }));
      setComment('');
    });

  const decide = (status) =>
    act(async () => {
      if (status === 'changes_requested' && !comment.trim()) throw new Error('Describe the changes you want.');
      if (comment.trim()) unwrap(await supabase.from('proof_comments').insert({ proof_id: p.id, author_id: user.id, body: comment.trim() }));
      unwrap(await supabase.from('proofs').update({ status }).eq('id', p.id));
      setComment('');
    }, status === 'approved' ? 'Proof approved.' : 'Change request sent.');

  const upload = () =>
    act(async () => {
      if (!file) throw new Error('Choose the proof file first.');
      const v = validateFiles([file], FILE_RULES.proof);
      if (!v.ok) throw new Error(v.error);
      const up = await uploadFile('proofs', `${quotation.customer_id}/${quotation.id}`, file);
      try {
        unwrap(await supabase.from('proofs').insert({ quotation_id: quotation.id, file_name: up.name, file_path: up.path, file_type: up.type, note: note.trim() || null }));
      } catch (e) {
        await removeFiles('proofs', [up.path]);
        throw e;
      }
      setFile(null);
      setNote('');
    }, 'Proof uploaded. The customer has been notified.');

  return (
    <section className="card">
      <div className="row-between">
        <h2>Design proofs</h2>
        {proofs.length > 1 && (
          <div className="seg" role="group" aria-label="Proof version">
            {proofs.map((x, i) => (
              <button key={x.id} aria-pressed={i === sel} onClick={() => setSel(i)}>
                v{x.version}
              </button>
            ))}
          </div>
        )}
      </div>

      {!p && <p className="muted small">{mode === 'customer' ? 'AJZ will upload a design proof here for your approval before production.' : 'No proof uploaded yet.'}</p>}

      {p && (
        <>
          <div className="row-between small">
            <span className="muted">Version {p.version} · uploaded {date(p.created_at)}</span>
            <span className={`badge ${p.status === 'approved' ? 'badge-success' : p.status === 'sent' ? 'badge-accent' : ''}`}>{STATUS_TEXT[p.status]}</span>
          </div>
          <ProofPreview proof={p} />
          {p.note && <p className="muted small">{p.note}</p>}
          <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            {p.comments.length === 0 && <p className="muted small">No comments on this version.</p>}
            {p.comments.map((c) => (
              <div key={c.id} className="small">
                <strong>{c.author_id === quotation.customer_id ? quotation.customer_name : 'AJZ Signages'}</strong> <span className="muted xs">{dateTime(c.created_at)}</span>
                <div className="muted" style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
              </div>
            ))}
          </div>
          <label className="field">
            {canDecide ? 'Comment or change request' : 'Add a comment'}
            <textarea rows={2} value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} placeholder={canDecide ? 'e.g. Make the logo 10% bigger and use warm white' : ''} />
          </label>
          <FormError>{error}</FormError>
          <div className="row">
            {canDecide ? (
              <>
                <button className="btn" disabled={busy} onClick={() => decide('approved')}>Approve this proof</button>
                <button className="btn btn-ghost" disabled={busy} onClick={() => decide('changes_requested')}>Request changes</button>
              </>
            ) : (
              <button className="btn btn-ghost" disabled={busy || !comment.trim()} onClick={addComment}>Post comment</button>
            )}
            {busy && <Spinner />}
          </div>
          {mode === 'customer' && p.status === 'approved' && <p style={{ color: 'var(--success)', fontWeight: 700 }}>You approved this proof. Production starts once your down payment is verified.</p>}
        </>
      )}

      {mode === 'staff' && (
        <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <strong className="small">Upload a new version</strong>
          <span className="muted xs">Export from CorelDRAW as PDF (convert text to curves) or as a JPG/PNG. The customer is notified.</span>
          <div className="form-grid">
            <label className="field">
              Proof file
              <input type="file" accept={FILE_RULES.proof.accept} onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            <label className="field">
              Note to customer <span className="opt">Optional</span>
              <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="What changed in this version" />
            </label>
          </div>
          <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy || !file} onClick={upload}>
            <Upload size={18} aria-hidden /> Upload proof
          </button>
        </div>
      )}
    </section>
  );
}
