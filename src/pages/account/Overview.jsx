import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { date } from '../../lib/format';

export default function Overview() {
  const { user, profile } = useAuth();
  const state = useAsync(async () => {
    const [quotes, unread] = await Promise.all([
      supabase.from('quotations').select('id, reference_number, project_title, product_name, status, created_at').eq('customer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('customer_id', user.id).neq('sender_id', user.id).is('read_at', null),
    ]);
    return { quotes: unwrap(quotes), unread: unread.count || 0 };
  }, [user.id]);

  return (
    <>
      <Seo title="My dashboard" noindex />
      <div className="page-title">
        <div>
          <div className="muted small">Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}</div>
          <h1>Overview</h1>
        </div>
        <Link className="btn" to="/request-quotation"><Plus size={18} aria-hidden /> New quotation request</Link>
      </div>
      <AsyncView state={state} empty={() => false}>
        {({ quotes, unread }) => {
          const count = (list) => quotes.filter((q) => list.includes(q.status)).length;
          const kpis = [
            ['Total requests', quotes.length],
            ['Pending', count(['pending_review'])],
            ['Being reviewed', count(['under_review', 'awaiting_customer_info', 'quotation_prepared'])],
            ['Awaiting your approval', count(['awaiting_customer_approval'])],
            ['Approved / in progress', count(['approved', 'in_production', 'ready_for_pickup', 'for_installation'])],
            ['Completed', count(['completed'])],
          ];
          return (
            <>
              <div className="kpis">
                {kpis.map(([l, v], i) => (
                  <div key={l} className={`kpi ${i === 3 && v > 0 ? 'accent' : ''}`}>
                    <div className="kpi-label">{l}</div>
                    <div className="kpi-value">{v}</div>
                  </div>
                ))}
              </div>
              {unread > 0 && (
                <div className="alert alert-info">
                  You have {unread} unread message{unread > 1 ? 's' : ''} from AJZ. <Link to="/account/messages">Open messages</Link>
                </div>
              )}
              <section className="stack">
                <div className="row-between">
                  <h2 style={{ fontSize: 22, letterSpacing: 0 }}>Recent quotations</h2>
                  <Link to="/account/quotations" className="small">See all</Link>
                </div>
                {quotes.length === 0 ? (
                  <div className="card"><p className="muted">You have no quotation requests yet.</p><Link className="btn" style={{ alignSelf: 'flex-start' }} to="/request-quotation">Request a quotation</Link></div>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th scope="col">Reference</th><th scope="col">Project</th><th scope="col">Product</th><th scope="col">Submitted</th><th scope="col">Status</th></tr></thead>
                      <tbody>
                        {quotes.slice(0, 5).map((q) => (
                          <tr key={q.id}>
                            <th scope="row"><Link to={`/account/quotations/${q.id}`}>{q.reference_number}</Link></th>
                            <td>{q.project_title}</td>
                            <td className="muted">{q.product_name}</td>
                            <td className="muted">{date(q.created_at)}</td>
                            <td><StatusBadge status={q.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          );
        }}
      </AsyncView>
    </>
  );
}
