import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { time } from '../../lib/format';

const DOW = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const ymd = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

export default function Installations() {
  const { isStaff } = useAuth();
  const toast = useToast();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [sel, setSel] = useState(ymd(new Date()));

  const state = useAsync(async () => {
    const start = new Date(month.getFullYear(), month.getMonth() - 1, 20);
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 12);
    return unwrap(
      await supabase
        .from('installations')
        .select('*, quotation:quotations(id, reference_number, project_title, customer_name), installer:profiles!installations_installer_id_fkey(full_name)')
        .gte('scheduled_at', start.toISOString())
        .lt('scheduled_at', end.toISOString())
        .order('scheduled_at'),
    );
  }, [month]);

  const days = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7; // Monday first
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const byDay = useMemo(() => {
    const m = {};
    for (const e of state.data || []) (m[ymd(new Date(e.scheduled_at))] ||= []).push(e);
    return m;
  }, [state.data]);

  const setStatus = async (e, status) => {
    const { error } = await supabase.from('installations').update({ status }).eq('id', e.id);
    if (error) toast(error.message, 'error');
    else {
      toast(`Marked ${status}.`);
      state.reload();
    }
  };

  const selEvents = byDay[sel] || [];
  return (
    <>
      <Seo title="Installations" noindex />
      <div className="page-title">
        <div><div className="muted small">Site visits and installations. Schedule them from a quotation page.</div><h1>{month.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</h1></div>
        <div className="row">
          <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={20} /></button>
          <button className="btn btn-ghost btn-sm" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSel(ymd(d)); }}>Today</button>
          <button className="icon-btn" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={20} /></button>
        </div>
      </div>
      <AsyncView state={state} empty={() => false}>
        {() => (
          <div className="split">
            <div className="main-col" style={{ overflowX: 'auto' }}>
              <div className="cal" style={{ minWidth: 640 }}>
                {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
                {days.map((d) => {
                  const key = ymd(d);
                  const ev = byDay[key] || [];
                  return (
                    <button key={key} className={`cal-day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${key === sel ? 'sel' : ''}`} onClick={() => setSel(key)} aria-label={`${d.toDateString()}, ${ev.length} scheduled`}>
                      <span className="small bold">{d.getDate()}</span>
                      {ev.slice(0, 3).map((e) => (
                        <span key={e.id} className={`cal-ev ${e.type === 'site_visit' ? 'visit' : ''}`} style={{ opacity: e.status === 'cancelled' ? 0.4 : 1 }}>{time(e.scheduled_at)} {e.quotation?.project_title}</span>
                      ))}
                      {ev.length > 3 && <span className="muted xs">+{ev.length - 3} more</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <aside className="side-col">
              <div className="card">
                <h2>{new Date(`${sel}T00:00:00`).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
                {selEvents.length === 0 && <p className="muted small">Nothing scheduled.</p>}
                {selEvents.map((e) => (
                  <div key={e.id} className="stack-sm small" style={{ borderLeft: `3px solid ${e.type === 'site_visit' ? 'var(--info)' : 'var(--red)'}`, paddingLeft: 12 }}>
                    <strong>{time(e.scheduled_at)} · {e.type === 'site_visit' ? 'Site visit' : 'Installation'}</strong>
                    <span>{isStaff ? <Link to={`/admin/quotations/${e.quotation?.id}`}>{e.quotation?.reference_number}</Link> : e.quotation?.reference_number} · {e.quotation?.customer_name}</span>
                    <span className="muted">{e.location || 'No location'} · Installer: {e.installer?.full_name || 'not set'}</span>
                    {e.notes && <span className="muted">{e.notes}</span>}
                    <span className="row">
                      <span className="badge">{e.status}</span>
                      {e.status === 'scheduled' && <button className="link-btn xs" onClick={() => setStatus(e, 'done')}>Mark done</button>}
                      {e.status === 'scheduled' && isStaff && <button className="link-btn xs" style={{ color: 'var(--muted)' }} onClick={() => setStatus(e, 'cancelled')}>Cancel</button>}
                    </span>
                  </div>
                ))}
                <div className="row xs muted" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, background: 'var(--red)' }} /> Installation</span>
                  <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, background: 'var(--info)' }} /> Site visit</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </AsyncView>
    </>
  );
}
