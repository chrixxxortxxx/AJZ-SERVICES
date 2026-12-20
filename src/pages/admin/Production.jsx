import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { BOARD_COLUMNS } from '../../lib/constants';
import { date } from '../../lib/format';

export default function Production() {
  const { isStaff, user, role } = useAuth();
  const toast = useToast();
  const state = useAsync(async () => {
    let q = supabase
      .from('quotations')
      .select('id, reference_number, project_title, customer_name, product_name, status, expected_completion, assigned_to, assignee:profiles!quotations_assigned_to_fkey(full_name), proofs(status), payments(status)')
      .in('status', BOARD_COLUMNS.map((c) => c.status))
      .order('expected_completion', { ascending: true, nullsFirst: false });
    if (role === 'installer') q = q.eq('assigned_to', user.id);
    const rows = unwrap(await q);
    const cutoff = new Date(Date.now() - 30 * 86400000);
    return rows.filter((r) => r.status !== 'completed' || !r.expected_completion || new Date(r.expected_completion) > cutoff);
  }, [role]);

  const move = async (job, dir) => {
    const idx = BOARD_COLUMNS.findIndex((c) => c.status === job.status);
    const next = BOARD_COLUMNS[idx + dir];
    if (!next) return;
    if (job.status === 'approved' && dir > 0 && !job.payments.some((p) => p.status === 'verified')) {
      if (!window.confirm('No verified payment yet. Start production anyway?')) return;
    }
    state.setData((rows) => rows.map((r) => (r.id === job.id ? { ...r, status: next.status } : r)));
    const { error } = await supabase.rpc('set_quotation_status', { p_quotation: job.id, p_status: next.status, p_remarks: `Moved on production board to ${next.title}` });
    if (error) {
      toast(error.message, 'error');
      state.reload();
    } else toast(`${job.reference_number} moved to ${next.title}. Customer notified.`);
  };

  const today = new Date(new Date().toDateString());
  return (
    <>
      <Seo title="Production board" noindex />
      <div className="page-title">
        <div><div className="muted small">Active jobs by stage. Moving a job updates the customer's tracking and sends them an alert.</div><h1>Production board</h1></div>
      </div>
      <AsyncView state={state} emptyTitle="No active jobs" emptyText="Approved quotations appear here.">
        {(rows) => (
          <div className="board">
            {BOARD_COLUMNS.map((col, ci) => {
              const jobs = rows.filter((r) => r.status === col.status);
              return (
                <section key={col.status} className="board-col" aria-label={col.title}>
                  <div className="board-col-head"><span>{col.title}</span><span className="badge">{jobs.length}</span></div>
                  <div className="board-cards">
                    {jobs.map((j) => {
                      const late = j.expected_completion && new Date(j.expected_completion) < today && j.status !== 'completed';
                      const proofOk = j.proofs.some((p) => p.status === 'approved');
                      const paidOk = j.payments.some((p) => p.status === 'verified');
                      return (
                        <article key={j.id} className={`job ${late ? 'late' : ''} ${j.status === 'completed' ? 'done' : ''}`}>
                          <Link to={isStaff ? `/admin/quotations/${j.id}` : '#'} className="red xs bold" style={{ textDecoration: 'none' }}>{j.reference_number}</Link>
                          <strong>{j.project_title}</strong>
                          <span className="muted xs">{j.customer_name} · {j.product_name}</span>
                          {j.status === 'approved' && (
                            <span className="xs">
                              <span style={{ color: proofOk ? 'var(--success)' : 'var(--muted)' }}>{proofOk ? '✓ Proof approved' : '○ Proof pending'}</span>
                              {' · '}
                              <span style={{ color: paidOk ? 'var(--success)' : 'var(--muted)' }}>{paidOk ? '✓ Paid' : '○ Payment pending'}</span>
                            </span>
                          )}
                          <span className="row-between xs">
                            <span style={{ color: late ? 'var(--danger-text)' : 'var(--muted)' }}>{j.expected_completion ? `Due ${date(j.expected_completion, { month: 'short', day: 'numeric' })}` : 'No due date'}</span>
                            <span className="muted">{j.assignee?.full_name || 'Unassigned'}</span>
                          </span>
                          {isStaff && (
                            <span className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                              <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} disabled={ci === 0} onClick={() => move(j, -1)} aria-label={`Move ${j.reference_number} back`}>← Back</button>
                              <button className="btn btn-sm" style={{ flex: 1 }} disabled={ci === BOARD_COLUMNS.length - 1} onClick={() => move(j, 1)} aria-label={`Move ${j.reference_number} forward`}>Next →</button>
                            </span>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </AsyncView>
    </>
  );
}
