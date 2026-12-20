import { useMemo, useState } from 'react';
import Seo from '../../components/common/Seo';
import { AsyncView, FormError } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { ROLES } from '../../lib/constants';
import { dateTime, initials, isEmail } from '../../lib/format';

const PERMS = [
  ['Reply to customers, manage quotations', true, true, false],
  ['Upload proofs, schedule installations', true, true, false],
  ['Move jobs on the production board', true, true, false],
  ['See assigned jobs and installations', true, true, true],
  ['Set prices, verify payments', true, false, false],
  ['Reports, team, website settings', true, false, false],
];

export default function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('staff');
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const team = useAsync(async () => unwrap(await supabase.from('profiles').select('id, full_name, email, role, created_at').neq('role', 'customer').order('role')), []);
  const log = useAsync(async () => unwrap(await supabase.from('activity_log').select('*, actor:profiles(full_name, email)').order('created_at', { ascending: false }).limit(300)), []);

  const setRoleFor = async (profileId, next) => {
    const { error: err } = await supabase.from('profiles').update({ role: next }).eq('id', profileId);
    if (err) return toast(err.message, 'error');
    toast('Role updated.');
    team.reload();
    log.reload();
  };

  const add = async () => {
    setError('');
    if (!isEmail(email)) return setError('Enter the email they registered with.');
    const { data, error: err } = await supabase.from('profiles').select('id, role').eq('email', email.trim().toLowerCase()).maybeSingle();
    if (err) return setError(err.message);
    if (!data) return setError('No account with that email yet. Ask them to register on the website first, then add them here.');
    await setRoleFor(data.id, role);
    setEmail('');
  };

  const entries = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (log.data || []).filter((l) => !t || `${l.actor?.full_name || ''} ${l.action} ${l.entity_id || ''}`.toLowerCase().includes(t));
  }, [log.data, q]);

  return (
    <>
      <Seo title="Team & activity" noindex />
      <div className="page-title"><div><div className="muted small">Who can do what, and who changed what.</div><h1>Team &amp; activity</h1></div></div>
      <div className="split">
        <div className="main-col" style={{ flex: '1 1 440px' }}>
          <section className="card">
            <h2>Team members</h2>
            <AsyncView state={team} emptyTitle="Only you so far">
              {(rows) => rows.map((m) => (
                <div key={m.id} className="row" style={{ flexWrap: 'nowrap', borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                  <span className="avatar">{initials(m.full_name || m.email)}</span>
                  <span className="grow"><strong style={{ display: 'block' }}>{m.full_name || '—'}</strong><span className="muted xs">{m.email}</span></span>
                  <label className="sr-only" htmlFor={`role-${m.id}`}>Role for {m.full_name}</label>
                  <select id={`role-${m.id}`} className="input" style={{ width: 170 }} value={m.role} disabled={m.id === user.id} onChange={(e) => setRoleFor(m.id, e.target.value)}>
                    {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{k === 'customer' ? 'Remove from team' : v}</option>)}
                  </select>
                </div>
              ))}
            </AsyncView>
            <div className="stack-sm" style={{ paddingTop: 6 }}>
              <strong className="small">Add a team member</strong>
              <span className="muted xs">They register on the website first (as a customer), then you give them a role here.</span>
              <div className="row">
                <input className="input grow" type="email" placeholder="Their account email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Team member email" />
                <select className="input" style={{ width: 150 }} value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role"><option value="staff">Staff</option><option value="installer">Installer</option><option value="admin">Owner / Admin</option></select>
                <button className="btn" onClick={add}>Add</button>
              </div>
              <FormError>{error}</FormError>
            </div>
          </section>
          <section className="card">
            <h2>What each role can do</h2>
            <div className="table-wrap" style={{ border: 0 }}>
              <table className="table" style={{ minWidth: 460 }}>
                <thead><tr><th scope="col">Permission</th><th scope="col">Owner</th><th scope="col">Staff</th><th scope="col">Installer</th></tr></thead>
                <tbody>{PERMS.map(([p, ...v]) => <tr key={p}><th scope="row" style={{ fontWeight: 500 }}>{p}</th>{v.map((x, i) => <td key={i} className={x ? '' : 'muted'}>{x ? 'Yes' : 'No'}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </section>
        </div>
        <section className="card side-col" style={{ flex: '1 1 440px' }}>
          <div className="row-between"><h2>Activity log</h2><input className="input" type="search" style={{ maxWidth: 260 }} placeholder="Search person, quotation or action" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search activity" /></div>
          <AsyncView state={log} emptyTitle="No activity yet">
            {() => (
              <ol className="stack-sm" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {entries.map((l) => (
                  <li key={l.id} className="row small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                    <span className="muted xs" style={{ flex: '0 0 120px' }}>{dateTime(l.created_at)}</span>
                    <span><strong>{l.actor?.full_name || l.actor?.email || 'System'}</strong> <span className="muted">{l.action}</span> <span className="red bold">{l.entity_id}</span></span>
                  </li>
                ))}
                {entries.length === 0 && <li className="muted small">No activity matches your search.</li>}
              </ol>
            )}
          </AsyncView>
          <p className="muted xs">Entries are written automatically and cannot be edited or deleted.</p>
        </section>
      </div>
    </>
  );
}
