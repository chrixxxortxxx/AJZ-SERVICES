import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { date, dateTime } from '../../lib/format';

export default function Dashboard() {
  const { profile, isStaff } = useAuth();
  const state = useAsync(async () => {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const until = new Date(since.getTime() + 7 * 86400000);
    const [quotes, recent, payments, installs, materials] = await Promise.all([
      isStaff ? supabase.from('quotations').select('status') : { data: [] },
      isStaff ? supabase.from('quotations').select('id, reference_number, customer_name, project_title, product_name, status, created_at').order('created_at', { ascending: false }).limit(8) : { data: [] },
      isStaff ? supabase.from('payments').select('id', { count: 'exact', head: true }).eq('status', 'submitted') : { count: 0 },
      supabase.from('installations').select('id, type, scheduled_at, location, quotation:quotations(reference_number, project_title)').gte('scheduled_at', since.toISOString()).lt('scheduled_at', until.toISOString()).neq('status', 'cancelled').order('scheduled_at'),
      supabase.from('materials').select('id, name, quantity, reorder_level, unit'),
    ]);
    const q = unwrap(quotes) || [];
    const count = (s) => q.filter((x) => s.includes(x.status)).length;
    return {
      kpis: isStaff
        ? [
            ['Total quotations', q.length],
            ['Pending', count(['pending_review']), true],
            ['Under review', count(['under_review', 'awaiting_customer_info', 'quotation_prepared'])],
            ['Approved / in progress', count(['approved', 'in_production', 'ready_for_pickup', 'for_installation'])],
            ['Rejected / cancelled', count(['rejected', 'cancelled'])],
            ['Completed', count(['completed'])],
          ]
        : [],
      recent: unwrap(recent) || [],
      toVerify: payments.count || 0,
      installs: unwrap(installs) || [],
      low: (unwrap(materials) || []).filter((m) => Number(m.quantity) <= Number(m.reorder_level)),
    };
  }, [isStaff]);

  return (
    <>
      <Seo title="Admin dashboard" noindex />
      <div className="page-title">
        <div>
          <div className="muted small">AJZ Signages · {profile?.full_name}</div>
          <h1>Dashboard</h1>
        </div>
      </div>
      <AsyncView state={state} empty={() => false}>
        {(d) => (
          <>
            {d.kpis.length > 0 && (
              <div className="kpis">
                {d.kpis.map(([l, v, accent]) => (
                  <div key={l} className={`kpi ${accent && v ? 'accent' : ''}`}><div className="kpi-label">{l}</div><div className="kpi-value">{v}</div></div>
                ))}
              </div>
            )}
            <div className="row">
              {d.toVerify > 0 && <Link className="btn btn-ghost" to="/admin/payments">{d.toVerify} payment{d.toVerify > 1 ? 's' : ''} to verify</Link>}
              {d.low.length > 0 && <Link className="btn btn-ghost" to="/admin/materials">{d.low.length} material{d.low.length > 1 ? 's' : ''} low on stock</Link>}
            </div>
            <div className="split">
              {isStaff && (
                <section className="main-col">
                  <div className="row-between"><h2 style={{ fontSize: 22, letterSpacing: 0 }}>Recent quotation requests</h2><Link to="/admin/quotations" className="small">All quotations</Link></div>
                  {d.recent.length === 0 ? <p className="muted">No requests yet.</p> : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead><tr><th scope="col">Reference</th><th scope="col">Customer</th><th scope="col">Project</th><th scope="col">Date</th><th scope="col">Status</th></tr></thead>
                        <tbody>
                          {d.recent.map((q) => (
                            <tr key={q.id}>
                              <th scope="row"><Link to={`/admin/quotations/${q.id}`}>{q.reference_number}</Link></th>
                              <td>{q.customer_name}</td>
                              <td>{q.project_title}<div className="muted xs">{q.product_name}</div></td>
                              <td className="muted">{date(q.created_at)}</td>
                              <td><StatusBadge status={q.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
              <section className="side-col">
                <div className="card">
                  <h2>Next 7 days</h2>
                  {d.installs.length === 0 ? <p className="muted small">No installations or site visits scheduled.</p> : d.installs.map((i) => (
                    <div key={i.id} className="small" style={{ borderLeft: `3px solid ${i.type === 'site_visit' ? 'var(--info)' : 'var(--red)'}`, paddingLeft: 12 }}>
                      <strong>{dateTime(i.scheduled_at)}</strong>
                      <div>{i.type === 'site_visit' ? 'Site visit' : 'Installation'} · {i.quotation?.project_title}</div>
                      <div className="muted">{i.quotation?.reference_number}{i.location ? ` · ${i.location}` : ''}</div>
                    </div>
                  ))}
                  <Link to="/admin/installations" className="small">Open calendar</Link>
                </div>
              </section>
            </div>
          </>
        )}
      </AsyncView>
    </>
  );
}
