import { TRACKING_STEPS } from '../../lib/constants';
import { statusLabel } from '../../lib/constants';
import { dateTime, date } from '../../lib/format';
import { trackingProgress } from '../../services/quotations';
import { AttachmentCard } from '../common/Files';

export function TrackingBar({ quotation }) {
  const done = trackingProgress(quotation);
  return (
    <div className="card">
      <div className="row-between">
        <h2>Order tracking</h2>
        <span className="muted small">
          Expected completion: <strong style={{ color: 'var(--white)' }}>{quotation.expected_completion ? date(quotation.expected_completion) : 'to be set by AJZ'}</strong>
        </span>
      </div>
      <ol className="timeline" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {TRACKING_STEPS.map((s) => (
          <li key={s.key} className={`timeline-step ${done[s.key] ? 'done' : ''}`}>
            <div className="t-label">{s.label}</div>
            <div className="muted xs">{done[s.key] ? 'Done' : ''}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HistoryList({ history }) {
  if (!history?.length) return <p className="muted small">No changes yet.</p>;
  return (
    <ol className="history" style={{ listStyle: 'none', margin: 0 }}>
      {[...history].reverse().map((h) => (
        <li key={h.id}>
          <div style={{ fontWeight: 600 }}>
            {h.previous_status ? `${statusLabel(h.previous_status)} → ` : ''}
            {statusLabel(h.new_status)}
          </div>
          <div className="muted xs">{dateTime(h.created_at)}</div>
          {h.remarks && <div className="muted small">{h.remarks}</div>}
        </li>
      ))}
    </ol>
  );
}

export function SpecList({ q }) {
  const rows = [
    ['Product / service', q.product_name],
    ['Quantity', q.quantity],
    ['Dimensions', q.dimensions],
    ['Material', q.material],
    ['Preferred color', q.preferred_color],
    ['Installation', q.installation_required ? 'Yes' : 'No'],
    ['Location', q.project_location],
    ['Target date', q.target_date ? date(q.target_date) : null],
  ];
  return (
    <>
      <dl className="kv" style={{ margin: 0 }}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v || '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="small">
        <div className="muted" style={{ marginBottom: 4 }}>Description</div>
        <p style={{ whiteSpace: 'pre-wrap' }}>{q.description}</p>
      </div>
      {q.additional_notes && (
        <div className="small">
          <div className="muted" style={{ marginBottom: 4 }}>Additional notes</div>
          <p style={{ whiteSpace: 'pre-wrap' }}>{q.additional_notes}</p>
        </div>
      )}
    </>
  );
}

export function AttachmentGrid({ attachments }) {
  if (!attachments?.length) return <p className="muted small">No files attached.</p>;
  return (
    <div className="grid-4" style={{ gap: 12 }}>
      {attachments.map((a) => (
        <AttachmentCard key={a.id} bucket="quotation-attachments" path={a.file_path} name={a.file_name} type={a.file_type} size={a.file_size} />
      ))}
    </div>
  );
}
