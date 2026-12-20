import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { uploadPublicImage, validateFiles } from '../../lib/files';
import { FILE_RULES } from '../../lib/constants';
import { Spinner } from '../common/States';

/** Upload one public image (products, gallery, articles, site assets). value = { url, path } */
export default function ImageField({ label, bucket, folder, value, onChange, aspect = '4 / 3' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file) => {
    if (!file) return;
    const v = validateFiles([file], { ...FILE_RULES.publicImage, maxFiles: 1 });
    if (!v.ok) return setError(v.error);
    setBusy(true);
    setError('');
    try {
      const up = await uploadPublicImage(bucket, folder, file);
      onChange({ url: up.url, path: up.path });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span>{label}</span>
      <div style={{ position: 'relative', aspectRatio: aspect, background: 'var(--bg)', border: '1px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', maxWidth: 360 }}>
        {value?.url ? <img src={value.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="row muted small">{busy ? <Spinner /> : <Upload size={18} aria-hidden />} {busy ? 'Uploading…' : 'Choose image'}</span>}
        <input type="file" accept={FILE_RULES.publicImage.accept} aria-label={label} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
        {value?.url && (
          <button type="button" className="icon-btn" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,0.7)' }} aria-label="Remove image" onClick={() => onChange({ url: null, path: null })}>
            <X size={16} />
          </button>
        )}
      </div>
      <span className="hint">JPG, PNG or WebP · up to 10 MB</span>
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

/** Several images with order (product photos, gallery photos). items = [{ id?, image_url, file_path }] */
export function ImageList({ bucket, folder, items, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const add = async (files) => {
    const list = Array.from(files || []);
    const v = validateFiles(list, FILE_RULES.publicImage, items.length);
    if (!v.ok) return setError(v.error);
    setBusy(true);
    setError('');
    try {
      const added = [];
      for (const f of list) {
        const up = await uploadPublicImage(bucket, folder, f);
        added.push({ image_url: up.url, file_path: up.path });
      }
      onChange([...items, ...added]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const move = (i, d) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="field">
      <span>More photos</span>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
        {items.map((it, i) => (
          <div key={it.file_path || it.image_url} style={{ position: 'relative', aspectRatio: '1 / 1', border: '1px solid var(--border)' }}>
            <img src={it.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div className="row" style={{ position: 'absolute', bottom: 4, left: 4, right: 4, justifyContent: 'space-between', flexWrap: 'nowrap', gap: 2 }}>
              <button type="button" className="icon-btn" style={{ width: 28, height: 28, background: 'rgba(0,0,0,0.7)' }} disabled={i === 0} aria-label="Move earlier" onClick={() => move(i, -1)}>‹</button>
              <button type="button" className="icon-btn" style={{ width: 28, height: 28, background: 'rgba(0,0,0,0.7)' }} aria-label="Remove photo" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></button>
              <button type="button" className="icon-btn" style={{ width: 28, height: 28, background: 'rgba(0,0,0,0.7)' }} disabled={i === items.length - 1} aria-label="Move later" onClick={() => move(i, 1)}>›</button>
            </div>
          </div>
        ))}
        <label style={{ aspectRatio: '1 / 1', border: '1px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative' }} className="muted small">
          {busy ? <Spinner /> : '+ Add'}
          <input type="file" multiple accept={FILE_RULES.publicImage.accept} aria-label="Add photos" onChange={(e) => { add(e.target.files); e.target.value = ''; }} style={{ position: 'absolute', inset: 0, opacity: 0 }} />
        </label>
      </div>
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
