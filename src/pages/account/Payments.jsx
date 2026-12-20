import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView, PaymentBadge, StatusBadge } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';
import { PAYMENT_METHODS, PAYMENT_KINDS } from '../../lib/constants';
import { date, money } from '../../lib/format';

export default function Payments() {
  const { user } = useAuth();
  const state = useAsync(async () => {
    const [payments, open] = await Promise.all([
      supabase.from('payments').select('*, quotation:quotations(reference_number, project_title)').eq('customer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('quotations').select('id, reference_number, project_title, status, quoted_amount, payments(amount, status)').eq('customer_id', user.id).in('status', ['approved', 'in_production', 'ready_for_pickup', 'for_installation']),
    ]);
    return { payments: unwrap(payments), open: unwrap(open) };
  }, [user.id]);

  return (
    <>
      <Seo title="Payments" noindex />
      <div className="page-title"><h1>Payments</h1></div>
      <AsyncView state={state} empty={() => false}>
        {({ payments, open }) => (
          <>
            {open.length > 0 && (
              <section className="stack">
                <h2 style={{ fontSize: 20, letterSpacing: 0 }}>Orders you can pay for</h2>
                <div className="grid-2">
                  {open.map((q) => {
                    const paid = q.payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0);
                    return (
                      <div key={q.id} className="card">
                        <div className="row-between"><strong>{q.reference_number}</strong><StatusBadge status={q.status} /></div>
                        <div>{q.project_title}</div>
                        <div className="line"><span className="muted">Total</span><span>{money(q.quoted_amount)}</span></div>
                        <div className="line"><span className="muted">Verified paid</span><span>{money(paid)}</span></div>
                        <div className="line bold"><span>Balance</span><span className="red">{money(Math.max(0, Number(q.quoted_amount || 0) - paid))}</span></div>
                        <Link className="btn" to={`/account/payments/new?quotation=${q.id}`}><CreditCard size={18} aria-hidden /> Pay now</Link>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
            <section className="stack">
              <h2 style={{ fontSize: 20, letterSpacing: 0 }}>Payment history</h2>
              {payments.length === 0 ? (
                <p className="muted">No payments yet. You can pay once you approve a quotation.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th scope="col">Payment no.</th><th scope="col">Quotation</th><th scope="col">Type</th><th scope="col">Method</th><th scope="col">Date</th><th scope="col" className="num">Amount</th><th scope="col">Status</th></tr></thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <th scope="row">{p.payment_number}</th>
                          <td>{p.quotation?.reference_number}</td>
                          <td className="muted">{PAYMENT_KINDS[p.kind]}</td>
                          <td className="muted">{PAYMENT_METHODS[p.method]}</td>
                          <td className="muted">{date(p.paid_on || p.created_at)}</td>
                          <td className="num">{money(p.amount)}</td>
                          <td>
                            <PaymentBadge status={p.status} />
                            {p.status === 'rejected' && p.admin_note && <div className="xs" style={{ color: 'var(--danger-text)', marginTop: 4 }}>{p.admin_note}</div>}
                          </td>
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
