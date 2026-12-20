import { useSearchParams, Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import ChatThread from '../../components/chat/ChatThread';
import { AsyncView } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase, unwrap } from '../../lib/supabase';

export default function Messages() {
  const { user, profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const current = params.get('quotation') || 'general';

  const state = useAsync(async () => {
    const [quotes, unread] = await Promise.all([
      supabase.from('quotations').select('id, reference_number, project_title').eq('customer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('messages').select('quotation_id').eq('customer_id', user.id).neq('sender_id', user.id).is('read_at', null),
    ]);
    const counts = {};
    for (const m of unwrap(unread)) counts[m.quotation_id || 'general'] = (counts[m.quotation_id || 'general'] || 0) + 1;
    return { quotes: unwrap(quotes), counts };
  }, [user.id, current]);

  return (
    <>
      <Seo title="Messages" noindex />
      <div className="page-title">
        <div>
          <div className="muted small">Talk to the AJZ team. Attach photos, screenshots, PDFs or design files.</div>
          <h1>Messages</h1>
        </div>
      </div>
      <AsyncView state={state} empty={() => false}>
        {({ quotes, counts }) => {
          const threads = [{ id: 'general', title: 'General questions', ref: 'Not about a specific order' }, ...quotes.map((q) => ({ id: q.id, title: q.project_title, ref: q.reference_number }))];
          const active = threads.find((t) => t.id === current) || threads[0];
          return (
            <div className="split-panes">
              <nav className="pane-list" aria-label="Conversations">
                {threads.map((t) => (
                  <button key={t.id} className="conv" aria-current={t.id === active.id} onClick={() => setParams(t.id === 'general' ? {} : { quotation: t.id })}>
                    <span className="avatar red">AJZ</span>
                    <span className="grow">
                      <span className="row-between" style={{ flexWrap: 'nowrap' }}>
                        <span className="ellipsis" style={{ fontWeight: 700 }}>{t.title}</span>
                        {counts[t.id] > 0 && <span className="count-pill">{counts[t.id]}</span>}
                      </span>
                      <span className="muted xs">{t.ref}</span>
                    </span>
                  </button>
                ))}
              </nav>
              <div className="pane-detail">
                <ChatThread
                  key={active.id}
                  customerId={user.id}
                  quotationId={active.id === 'general' ? null : active.id}
                  customerName={profile?.full_name || 'You'}
                  title={active.title}
                  subtitle={`${active.ref} · AJZ replies during shop hours`}
                  headerAction={active.id !== 'general' ? <Link className="link-btn small" to={`/account/quotations/${active.id}`}>View order</Link> : null}
                />
              </div>
            </div>
          );
        }}
      </AsyncView>
    </>
  );
}
