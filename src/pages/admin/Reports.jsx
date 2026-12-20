import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { money, date } from '../../lib/format';
import { statusLabel } from '../../lib/constants';

const PERIODS = { month: 'This month', quarter: 'Last 3 months', year: 'This year' };

function periodStart(p) {
  const d = new Date();
  if (p === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
  if (p === 'quarter') return new Date(d.getFullYear(), d.getMonth() - 2, 1);
  return new Date(d.getFullYear(), 0, 1);
}

function csv(rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Reference', 'Date', 'Customer', 'Product', 'Project', 'Status', 'Quoted', 'Verified paid'];
  return [head, ...rows.map((q) => [q.reference_number, date(q.created_at), q.customer_name, q.product_name, q.project_title, statusLabel(q.status), q.quoted_amount ?? '', q.paid])].map((r) => r.map(esc).join(',')).join('\n');
}

export default function Reports() {
  const [period, setPeriod] = useState('month');
  const state = useAsync(async () => {
    const yearAgo = new Date(new Date().getFullYear() - 1, new Date().getMonth(), 1).toISOString();
    const [quotes, payments] = await Promise.all([
      supabase.from('quotations').select('id, reference_number, customer_name, product_name, project_title, status, quoted_amount, created_at').gte('created_at', yearAgo),
      supabase.from('payments').select('quotation_id, amount, status, verified_at, created_at').eq('status', 'verified'),
    ]);
    return { quotes: unwrap(quotes), payments: unwrap(payments) };
  }, []);

  const r = useMemo(() => {
    if (!state.data) return null;
    const { quotes, payments } = state.data;
    const start = periodStart(period);
    const paidBy = {};
    for (const p of payments) paidBy[p.quotation_id] = (paidBy[p.quotation_id] || 0) + Number(p.amount);
    const inPeriod = quotes.filter((q) => new Date(q.created_at) >= start).map((q) => ({ ...q, paid: paidBy[q.id] || 0 }));
    const decided = inPeriod.filter((q) => ['approved', 'in_production', 'ready_for_pickup', 'for_installation', 'completed', 'cancelled', 'rejected'].includes(q.status));
    const approved = decided.filter((q) => !['cancelled', 'rejected'].includes(q.status));
    const collected = payments.filter((p) => new Date(p.verified_at || p.created_at) >= start).reduce((s, p) => s + Number(p.amount), 0);
    const balances = quotes
      .filter((q) => ['approved', 'in_production', 'ready_for_pickup', 'for_installation', 'completed'].includes(q.status) && q.quoted_amount !== null)
      .map((q) => ({ ...q, paid: paidBy[q.id] || 0, balance: Number(q.quoted_amount) - (paidBy[q.id] || 0) }))
      .filter((q) => q.balance > 0.009)
      .sort((a, b) => b.balance - a.balance);
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + i, 1);
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      return { label: d.toLocaleDateString('en-PH', { month: 'short' }), v: quotes.filter((q) => new Date(q.created_at) >= d && new Date(q.created_at) < next).length };
    });
    const counts = {};
    for (const q of inPeriod) counts[q.product_name] = (counts[q.product_name] || 0) + 1;
    const tops = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return {
      inPeriod, balances, months, tops,
      kpis: [
        ['Quotation requests', inPeriod.length],
        ['Approval rate', decided.length ? `${Math.round((approved.length / decided.length) * 100)}%` : '—'],
        ['Completed orders', inPeriod.filter((q) => q.status === 'completed').length],
        ['Money collected', money(collected)],
        ['Balances due', `${balances.length} · ${money(balances.reduce((s, q) => s + q.balance, 0))}`],
      ],
    };
  }, [state.data, period]);

  const exportCsv = () => {
    const blob = new Blob([csv(r.inPeriod)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ajz-quotations-${period}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const max = r ? Math.max(1, ...r.months.map((m) => m.v)) : 1;
  return (
    <>
      <Seo title="Reports" noindex />
      <div className="page-title">
        <div><div className="muted small">Figures come straight from your quotations and verified payments.</div><h1>Reports</h1></div>
        <div className="row">
          <div className="seg" role="group" aria-label="Period">{Object.entries(PERIODS).map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>)}</div>
          <button className="btn btn-ghost" onClick={exportCsv} disabled={!r}><Download size={16} aria-hidden /> Export CSV</button>
        </div>
      </div>
      <AsyncView state={state} empty={() => false}>
        {() => (
          <>
            <div className="kpis">{r.kpis.map(([l, v]) => <div key={l} className="kpi"><div className="kpi-label">{l}</div><div className="kpi-value" style={{ fontSize: String(v).length > 12 ? 20 : 30 }}>{v}</div></div>)}</div>
            <div className="split">
              <section className="card main-col" style={{ flex: '3 1 520px' }}>
                <h2>Quotation requests per month</h2>
                <div className="bars" role="img" aria-label={`Requests per month: ${r.months.map((m) => `${m.label} ${m.v}`).join(', ')}`}>
                  {r.months.map((m, i) => (
                    <div key={m.label}><span className="small bold">{m.v}</span><div className={`bar ${i === r.months.length - 1 ? 'now' : ''}`} style={{ height: `${(m.v / max) * 100}%` }} /></div>
                  ))}
                </div>
                <div className="row" style={{ flexWrap: 'nowrap', gap: 12 }}>{r.months.map((m) => <span key={m.label} className="muted xs" style={{ flex: 1, textAlign: 'center' }}>{m.label}</span>)}</div>
              </section>
              <section className="card side-col" style={{ flex: '2 1 340px' }}>
                <h2>Most requested products</h2>
                {r.tops.length === 0 ? <p className="muted small">No requests in this period.</p> : r.tops.map(([name, v]) => (
                  <div key={name} className="stack-sm">
                    <div className="line small"><span>{name}</span><strong>{v}</strong></div>
                    <div className="meter"><div style={{ width: `${(v / r.tops[0][1]) * 100}%` }} /></div>
                  </div>
                ))}
              </section>
            </div>
            <section className="stack">
              <h2 style={{ fontSize: 20, letterSpacing: 0 }}>Orders with balance due</h2>
              {r.balances.length === 0 ? <p className="muted">No outstanding balances.</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th scope="col">Quotation</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col" className="num">Total</th><th scope="col" className="num">Paid</th><th scope="col" className="num">Balance</th></tr></thead>
                    <tbody>
                      {r.balances.map((q) => (
                        <tr key={q.id}>
                          <th scope="row"><Link to={`/admin/quotations/${q.id}`}>{q.reference_number}</Link></th>
                          <td>{q.customer_name}</td>
                          <td className="muted">{statusLabel(q.status)}</td>
                          <td className="num">{money(q.quoted_amount)}</td>
                          <td className="num">{money(q.paid)}</td>
                          <td className="num red bold">{money(q.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </AsyncView>
    </>
  );
}
