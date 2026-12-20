import { useState } from 'react';
import { Star } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { AttachmentCard } from '../../components/common/Files';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { date } from '../../lib/format';

export default function Reviews() {
  const toast = useToast();
  const [tab, setTab] = useState('pending');
  const state = useAsync(async () => unwrap(await supabase.from('reviews').select('*, quotation:quotations(reference_number)').eq('status', tab).order('created_at', { ascending: false })), [tab]);

  const setStatus = async (r, status) => {
    const { error } = await supabase.from('reviews').update({ status }).eq('id', r.id);
    if (error) return toast(error.message, 'error');
    toast(status === 'approved' ? 'Review published.' : 'Review hidden.');
    state.reload();
  };

  return (
    <>
      <Seo title="Reviews" noindex />
      <div className="page-title"><div><div className="muted small">Reviews come only from customers with completed orders. Approve them to show them on the home page.</div><h1>Reviews</h1></div></div>
      <div className="seg" role="group" aria-label="Filter reviews">
        {[['pending', 'To approve'], ['approved', 'Published'], ['hidden', 'Hidden']].map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <AsyncView state={state} emptyTitle="No reviews here">
        {(rows) => (
          <div className="grid-2">
            {rows.map((r) => (
              <article key={r.id} className="review-card">
                <div className="stars" role="img" aria-label={`${r.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={18} color="var(--red)" fill={i < r.rating ? 'var(--red)' : 'none'} aria-hidden />)}</div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
                {r.photo_path && <div style={{ maxWidth: 260 }}><AttachmentCard bucket="review-photos" path={r.photo_path} name="Customer photo" type="image/jpeg" /></div>}
                <div className="muted small">{r.display_name} · {r.product_name} · {r.quotation?.reference_number} · {date(r.created_at)}</div>
                <div className="row">
                  {r.status !== 'approved' && <button className="btn btn-sm" onClick={() => setStatus(r, 'approved')}>Publish</button>}
                  {r.status !== 'hidden' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(r, 'hidden')}>Hide</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </AsyncView>
    </>
  );
}
