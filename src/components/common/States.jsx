import { LoaderCircle, CircleAlert, Inbox } from 'lucide-react';
import { STATUS, PAYMENT_STATUS } from '../../lib/constants';

export function Spinner({ size = 20, label = 'Loading' }) {
  return <LoaderCircle size={size} className="spin" role="img" aria-label={label} />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="page-loader">
      <div className="row">
        <Spinner /> <span>{label}</span>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="state">
      <Icon size={32} aria-hidden />
      {title && <h3>{title}</h3>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state" role="alert">
      <CircleAlert size={32} color="var(--danger-text)" aria-hidden />
      <h3>Something went wrong</h3>
      <p>{error}</p>
      {onRetry && (
        <button className="btn btn-ghost btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Loading / error / empty wrapper for an useAsync result. */
export function AsyncView({ state, empty, emptyTitle = 'Nothing here yet', emptyText, children }) {
  if (state.loading && !state.data) return <PageLoader />;
  if (state.error && !state.data) return <ErrorState error={state.error} onRetry={state.reload} />;
  const isEmpty = empty ? empty(state.data) : Array.isArray(state.data) && state.data.length === 0;
  if (isEmpty) return <EmptyState title={emptyTitle}>{emptyText}</EmptyState>;
  return children(state.data);
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: 'neutral' };
  return <span className={`badge badge-${s.tone}`}>{s.label}</span>;
}

export function PaymentBadge({ status }) {
  const s = PAYMENT_STATUS[status] || { label: status, tone: 'neutral' };
  return <span className={`badge badge-${s.tone}`}>{s.label}</span>;
}

export function FieldError({ children }) {
  if (!children) return null;
  return <span className="field-error">{children}</span>;
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <div className="alert alert-error" role="alert">
      <CircleAlert size={18} aria-hidden /> <span>{children}</span>
    </div>
  );
}
