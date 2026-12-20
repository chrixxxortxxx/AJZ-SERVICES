import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { date, money } from '../../lib/format';

export default function Quotations() {
  const { user } = useAuth();
  const state = useAsync(
    async () => unwrap(await supabase.from('quotations').select('id, reference_number, project_title, product_name, status, quoted_amount, created_at').eq('customer_id', user.id).order('created_at', { ascending: false })),
    [user.id],
  );

  return (
    <>
      <Seo title="My quotations" noindex />
      <div className="page-title">
        <h1>My quotations</h1>
        <Link className="btn" to="/request-quotation">New request</Link>
      </div>
      <AsyncView state={state} emptyTitle="No quotation requests yet" emptyText="Send your first request and it will appear here.">
        {(rows) => (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Reference</th><th scope="col">Project</th><th scope="col">Product</th><th scope="col">Submitted</th><th scope="col" className="num">Quoted</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q.id}>
                    <th scope="row">{q.reference_number}</th>
                    <td>{q.project_title}</td>
                    <td className="muted">{q.product_name}</td>
                    <td className="muted">{date(q.created_at)}</td>
                    <td className="num">{money(q.quoted_amount)}</td>
                    <td><StatusBadge status={q.status} /></td>
                    <td><Link className="link-btn" to={`/account/quotations/${q.id}`}>View details</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AsyncView>
    </>
  );
}
