import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { relative } from '../../lib/format';

export default function NotificationBell() {
  const { items, unread, markAllRead, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="bell-wrap" ref={ref}>
      <button className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={20} />
        {unread > 0 && <span className="bell-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="row-between" style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <strong>Notifications</strong>
            {unread > 0 && <button className="link-btn small" onClick={markAllRead}>Mark all read</button>}
          </div>
          {items.length === 0 && <p className="muted small" style={{ padding: 16 }}>No notifications yet.</p>}
          {items.map((n) => (
            <Link key={n.id} to={n.link || '#'} className="bell-item" onClick={() => { markRead(n.id); setOpen(false); }}>
              <span className={`dot ${n.read_at ? '' : 'on'}`} />
              <span>
                <span style={{ display: 'block', fontWeight: n.read_at ? 500 : 700 }}>{n.title}</span>
                {n.body && <span className="muted" style={{ display: 'block' }}>{n.body}</span>}
                <span className="muted xs">{relative(n.created_at)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
