import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../../components/common/Seo';
import ChatThread from '../../components/chat/ChatThread';
import { AsyncView, EmptyState } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { listConversations } from '../../services/messages';
import { supabase, unwrap } from '../../lib/supabase';
import { initials, relative, dateTime } from '../../lib/format';

function ContactInbox() {
  const state = useAsync(async () => unwrap(await supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(200)), []);
  const toggle = async (m) => {
    state.setData((rows) => rows.map((r) => (r.id === m.id ? { ...r, handled: !r.handled } : r)));
    await supabase.from('contact_messages').update({ handled: !m.handled }).eq('id', m.id);
  };
  return (
    <AsyncView state={state} emptyTitle="No contact form messages">
      {(rows) => (
        <div className="stack">
          {rows.map((m) => (
            <div key={m.id} className="card card-tight" style={{ opacity: m.handled ? 0.6 : 1 }}>
              <div className="row-between"><strong>{m.name}</strong><span className="muted xs">{dateTime(m.created_at)}</span></div>
              <div className="muted small">{m.contact}</div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{m.message}</p>
              <label className="check small"><input type="checkbox" checked={m.handled} onChange={() => toggle(m)} /> Handled</label>
            </div>
          ))}
        </div>
      )}
    </AsyncView>
  );
}

export default function Messages() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'chats';
  const customer = params.get('customer');
  const quotation = params.get('quotation') || null;
  const [q, setQ] = useState('');
  const state = useAsync(() => listConversations(), [customer, quotation]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (state.data || []).filter((c) => !t || `${c.customer?.full_name} ${c.customer?.email} ${c.quotation?.reference_number || ''} ${c.quotation?.project_title || ''}`.toLowerCase().includes(t));
  }, [state.data, q]);

  const active = (state.data || []).find((c) => c.customer_id === customer && (c.quotation_id || null) === quotation) || (customer ? { customer_id: customer, quotation_id: quotation, customer: null, quotation: null } : null);

  return (
    <>
      <Seo title="Inbox" noindex />
      <div className="page-title">
        <div><div className="muted small">Customer conversations, newest first. Updates live.</div><h1>Inbox</h1></div>
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'chats'} onClick={() => setParams({})}>Customer chats</button>
        <button role="tab" aria-selected={tab === 'contact'} onClick={() => setParams({ tab: 'contact' })}>Contact form</button>
      </div>
      {tab === 'contact' ? (
        <ContactInbox />
      ) : (
        <AsyncView state={state} empty={() => false}>
          {() => (
            <div className="split-panes">
              <div className="pane-list">
                <div style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
                  <label className="search"><Search size={16} color="var(--muted)" aria-hidden /><span className="sr-only">Search conversations</span><input type="search" placeholder="Search customer or reference" value={q} onChange={(e) => setQ(e.target.value)} /></label>
                </div>
                {list.length === 0 && <p className="muted small" style={{ padding: 16 }}>No conversations yet.</p>}
                {list.map((c) => (
                  <button key={c.key} className="conv" aria-current={active && active.customer_id === c.customer_id && (active.quotation_id || null) === (c.quotation_id || null)} onClick={() => setParams(c.quotation_id ? { customer: c.customer_id, quotation: c.quotation_id } : { customer: c.customer_id })}>
                    <span className="avatar">{initials(c.customer?.full_name)}</span>
                    <span className="grow">
                      <span className="row-between" style={{ flexWrap: 'nowrap' }}><span className="ellipsis" style={{ fontWeight: 700 }}>{c.customer?.full_name || c.customer?.email}</span><span className="muted xs nowrap">{relative(c.last.created_at)}</span></span>
                      <span className="muted xs" style={{ display: 'block' }}>{c.quotation ? `${c.quotation.reference_number} · ${c.quotation.project_title}` : 'General'}</span>
                      <span className="row-between" style={{ flexWrap: 'nowrap', marginTop: 4 }}>
                        <span className="ellipsis small" style={{ color: c.unread ? 'var(--white)' : 'var(--muted)' }}>{c.last.body || 'Sent an attachment'}</span>
                        {c.unread > 0 && <span className="count-pill">{c.unread}</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="pane-detail">
                {active ? (
                  <ChatThread
                    key={`${active.customer_id}:${active.quotation_id || 'general'}`}
                    customerId={active.customer_id}
                    quotationId={active.quotation_id}
                    customerName={active.customer?.full_name || 'Customer'}
                    title={active.customer?.full_name || 'Customer'}
                    subtitle={active.quotation ? `${active.quotation.reference_number} · ${active.quotation.project_title}` : 'General conversation'}
                    headerAction={active.quotation_id ? <Link className="link-btn small" to={`/admin/quotations/${active.quotation_id}`}>Open quotation</Link> : null}
                  />
                ) : (
                  <EmptyState title="Choose a conversation">Messages from customers appear on the left.</EmptyState>
                )}
              </div>
            </div>
          )}
        </AsyncView>
      )}
    </>
  );
}
