import { useState } from 'react';
import { CircleAlert, Pencil, Trash2 } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Modal from '../../components/common/Modal';
import { AsyncView, FormError } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';

const EMPTY = { name: '', category: '', quantity: 0, unit: 'pcs', reorder_level: 0, notes: '' };

function Editor({ item, onClose, onSaved }) {
  const [f, setF] = useState(item || EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.name.trim()) return setError('Enter a name.');
    if (Number(f.quantity) < 0 || Number(f.reorder_level) < 0) return setError('Numbers cannot be negative.');
    setBusy(true);
    try {
      const row = { name: f.name.trim(), category: f.category.trim() || null, quantity: Number(f.quantity), unit: f.unit.trim() || 'pcs', reorder_level: Number(f.reorder_level), notes: f.notes?.trim() || null };
      unwrap(item ? await supabase.from('materials').update(row).eq('id', item.id) : await supabase.from('materials').insert(row));
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal title={item ? 'Edit material' : 'Add material'} onClose={onClose}>
      <div className="form-grid">
        <label className="field">Name<input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field">Category<input value={f.category || ''} placeholder="Acrylic, Lighting, Printing…" onChange={(e) => setF({ ...f, category: e.target.value })} /></label>
        <label className="field">In stock<input type="number" min="0" step="0.01" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></label>
        <label className="field">Unit<input value={f.unit} placeholder="sheets, pcs, m, rolls" onChange={(e) => setF({ ...f, unit: e.target.value })} /></label>
        <label className="field">Reorder at<input type="number" min="0" step="0.01" value={f.reorder_level} onChange={(e) => setF({ ...f, reorder_level: e.target.value })} /></label>
      </div>
      <label className="field">Notes <span className="opt">Optional</span><input value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
    </Modal>
  );
}

export default function Materials() {
  const { isStaff } = useAuth();
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const state = useAsync(async () => unwrap(await supabase.from('materials').select('*').order('category').order('name')), []);

  const adjust = async (m, d) => {
    const quantity = Math.max(0, Number(m.quantity) + d);
    state.setData((rows) => rows.map((r) => (r.id === m.id ? { ...r, quantity } : r)));
    const { error } = await supabase.from('materials').update({ quantity }).eq('id', m.id);
    if (error) {
      toast(error.message, 'error');
      state.reload();
    }
  };
  const remove = async (m) => {
    if (!window.confirm(`Delete ${m.name}?`)) return;
    const { error } = await supabase.from('materials').delete().eq('id', m.id);
    if (error) toast(error.message, 'error');
    else state.reload();
  };

  const low = (state.data || []).filter((m) => Number(m.quantity) <= Number(m.reorder_level));
  return (
    <>
      <Seo title="Materials stock" noindex />
      <div className="page-title">
        <div><div className="muted small">Track materials and get warned before you run out.</div><h1>Materials stock</h1></div>
        {isStaff && <button className="btn" onClick={() => setEdit({})}>Add material</button>}
      </div>
      {low.length > 0 && (
        <div className="alert alert-info" role="status"><CircleAlert size={18} color="var(--red)" aria-hidden /> <span><strong>{low.length} item{low.length > 1 ? 's are' : ' is'} low on stock:</strong> <span className="muted">{low.map((m) => m.name).join(', ')}</span></span></div>
      )}
      <AsyncView state={state} emptyTitle="No materials yet" emptyText="Add the sheets, LEDs and rolls you keep in stock.">
        {(rows) => (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Material</th><th scope="col">Category</th><th scope="col">In stock</th><th scope="col">Reorder at</th><th scope="col">Status</th>{isStaff && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody>
                {rows.map((m) => {
                  const q = Number(m.quantity);
                  const st = q === 0 ? ['Out of stock', 'badge-accent'] : q <= Number(m.reorder_level) ? ['Low, reorder', 'badge-accent'] : ['OK', 'badge-success'];
                  return (
                    <tr key={m.id}>
                      <th scope="row">{m.name}{m.notes && <div className="muted xs" style={{ fontWeight: 400 }}>{m.notes}</div>}</th>
                      <td className="muted">{m.category || '—'}</td>
                      <td>
                        <span className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
                          {isStaff && <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Use one ${m.name}`} onClick={() => adjust(m, -1)}>−</button>}
                          <strong style={{ minWidth: 80, textAlign: 'center' }}>{q} {m.unit}</strong>
                          {isStaff && <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Add one ${m.name}`} onClick={() => adjust(m, 1)}>+</button>}
                        </span>
                      </td>
                      <td className="muted">{Number(m.reorder_level)} {m.unit}</td>
                      <td><span className={`badge ${st[1]}`}>{st[0]}</span></td>
                      {isStaff && (
                        <td><span className="row" style={{ flexWrap: 'nowrap' }}>
                          <button className="icon-btn" aria-label={`Edit ${m.name}`} onClick={() => setEdit(m)}><Pencil size={16} /></button>
                          <button className="icon-btn" aria-label={`Delete ${m.name}`} onClick={() => remove(m)}><Trash2 size={16} /></button>
                        </span></td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AsyncView>
      {edit && <Editor item={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={state.reload} />}
    </>
  );
}
