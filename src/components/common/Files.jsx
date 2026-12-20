import { useEffect, useMemo, useState } from 'react';
import { Upload, Download, X } from 'lucide-react';
import { validateFiles, extOf, isImageFile, isCorel } from '../../lib/files';
import { useSignedUrl } from '../../hooks/useSignedUrl';
import { bytes } from '../../lib/format';

/** Small preview chip for a File that has not been uploaded yet. */
export function PendingChip({ file, onRemove }) {
  const url = useMemo(() => (isImageFile(file) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return (
    <div className="file-chip">
      {url ? <img className="file-thumb" src={url} alt="" /> : <span className="file-ext">{extOf(file.name).toUpperCase().slice(0, 4) || 'FILE'}</span>}
      <span style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600, maxWidth: 170 }}>{file.name || 'screenshot.png'}</span>
        <span className="muted xs">{bytes(file.size)}</span>
      </span>
      {onRemove && (
        <button type="button" className="icon-btn plain" style={{ width: 32, height: 32 }} aria-label={`Remove ${file.name}`} onClick={onRemove}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/** Drag-and-drop / click / paste file picker with validation. Controlled: files + onChange. */
export function FileDropzone({ rule, files, onChange, label = 'Drop files here or browse', hint }) {
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');

  const add = (list) => {
    const v = validateFiles(list, rule, files.length);
    setError(v.error);
    if (v.ok) onChange([...files, ...Array.from(list)]);
  };

  return (
    <div className="stack-sm">
      <label
        className={`dropzone ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        <Upload size={28} color="var(--red)" aria-hidden />
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span className="muted small">{hint || `${rule.extensions.map((e) => e.toUpperCase()).join(', ')} · up to ${bytes(rule.maxBytes)} each`}</span>
        <input
          type="file"
          multiple={rule.maxFiles > 1}
          accept={rule.accept}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </label>
      {error && <span className="field-error" role="alert">{error}</span>}
      {files.length > 0 && (
        <div className="file-chips">
          {files.map((f, i) => (
            <PendingChip key={`${f.name}-${i}`} file={f} onRemove={() => onChange(files.filter((_, j) => j !== i))} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Uploaded private file: image preview or download card (CorelDRAW files are download-only). */
export function AttachmentCard({ bucket, path, name, type, size }) {
  const url = useSignedUrl(bucket, path);
  const meta = { file_name: name, file_type: type };
  if (isImageFile(meta)) {
    return (
      <a className="file-img" href={url || undefined} target="_blank" rel="noopener noreferrer" title={`Open ${name}`}>
        {url ? <img src={url} alt={name} loading="lazy" /> : <div style={{ height: 120 }} />}
      </a>
    );
  }
  return (
    <a className="file-card" href={url || undefined} download={name} target="_blank" rel="noopener noreferrer">
      <span className="file-ext">{extOf(name).toUpperCase().slice(0, 4) || 'FILE'}</span>
      <span className="grow">
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{name}</span>
        <span className="muted xs">
          {size ? `${bytes(size)} · ` : ''}
          {isCorel(meta) ? 'Download to open in CorelDRAW' : 'Download'}
        </span>
      </span>
      <Download size={18} color="var(--muted)" aria-hidden />
    </a>
  );
}
