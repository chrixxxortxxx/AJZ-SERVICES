import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, StatusBadge } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { QUOTATION_STATUSES } from '../../lib/constants';
import { date, money } from '../../lib/format';

export default function Quotations() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState('');
  const state = useAsync(async () => {
    let query = supabase.from('quotations').select('id, reference_number, customer_name, customer_email, business_name, project_title, product_name, status, quoted_amount, created_at').order('created_at', { ascending: false }).limit(500);
    if (status) query = query.eq('status', status);
    return unwrap(await query);
  }, [status]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (state.data || []).filter((r) => !t || `${r.reference_number} ${r.customer_name} ${r.customer_email} ${r.business_name || ''} ${r.project_title}`.toLowerCase().includes(t));
  }, [state.data, q]);

  return (
    <>
      <Seo title="Quotations" noindex />
      <div className="page-title"><h1>Quotations</h1></div>
      <div className="row">
        <label className="search grow" style={{ maxWidth: 420 }}>
          <Search size={16} color="var(--muted)" aria-hidden />
          <span className="sr-only">Search customers</span>
          <input type="search" placeholder="Search reference, customer, business or project" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})} style={{ minWidth: 240 }}>
            <option value="">All statuses</option>
            {QUOTATION_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <AsyncView state={state} emptyTitle="No quotations" emptyText={status ? 'None with this status.' : 'Requests from customers will appear here.'}>
        {() => (
          <>
            <p className="muted small" aria-live="polite">{rows.length} shown</p>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Reference</th><th scope="col">Customer</th><th scope="col">Project</th><th scope="col">Date</th><th scope="col" className="num">Quoted</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="clickable" onClick={() => navigate(`/admin/quotations/${r.id}`)}>
                      <th scope="row"><a href={`/admin/quotations/${r.id}`} onClick={(e) => { e.preventDefault(); navigate(`/admin/quotations/${r.id}`); }}>{r.reference_number}</a></th>
                      <td>{r.customer_name}<div className="muted xs">{r.business_name || r.customer_email}</div></td>
                      <td>{r.project_title}<div className="muted xs">{r.product_name}</div></td>
                      <td className="muted">{date(r.created_at)}</td>
                      <td className="num">{money(r.quoted_amount)}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AsyncView>
    </>
  );
}
