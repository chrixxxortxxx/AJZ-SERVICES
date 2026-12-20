import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, CircleCheck } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { getProduct, productImages } from '../../services/products';
import { money } from '../../lib/format';

const AVAIL = { made_to_order: 'Made to order', available: 'Available', unavailable: 'Currently unavailable' };

export default function ProductDetail() {
  const { slug } = useParams();
  const state = useAsync(() => getProduct(slug), [slug]);
  const [img, setImg] = useState(0);

  return (
    <div className="container" style={{ padding: '32px 32px 96px' }}>
      <AsyncView state={state} empty={(d) => !d} emptyTitle="Product not found" emptyText="It may have been removed. Browse the full catalog instead.">
        {(p) => {
          const imgs = productImages(p);
          const main = imgs[Math.min(img, imgs.length - 1)];
          return (
            <>
              <Seo title={p.name} description={p.description} image={p.image_url} />
              <nav aria-label="Breadcrumb" className="row small muted" style={{ marginBottom: 28 }}>
                <Link to="/products" className="row muted" style={{ textDecoration: 'none' }}><ChevronLeft size={16} aria-hidden /> Products &amp; Services</Link>
                <span>/</span><span>{p.category?.name}</span><span>/</span><span style={{ color: 'var(--white)' }}>{p.name}</span>
              </nav>
              <div className="split" style={{ gap: 48 }}>
                <div className="main-col" style={{ flex: '1 1 520px', gap: 12 }}>
                  <div style={{ aspectRatio: '4 / 3', background: 'var(--surface)', border: '1px solid var(--border)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {main ? <img src={main} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="muted">Photo coming soon</span>}
                  </div>
                  {imgs.length > 1 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 12 }}>
                      {imgs.map((src, i) => (
                        <button key={src} onClick={() => setImg(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === img} style={{ padding: 0, aspectRatio: '1 / 1', border: `2px solid ${i === img ? 'var(--red)' : 'var(--border)'}`, background: 'var(--surface)' }}>
                          <img src={src} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="side-col" style={{ flex: '1 1 400px', gap: 22 }}>
                  <div className="label">{p.category?.name}</div>
                  <h1 style={{ fontSize: 'clamp(34px, 4vw, 52px)' }}>{p.name}</h1>
                  <p className="lead" style={{ whiteSpace: 'pre-wrap' }}>{p.description}</p>
                  <div className="kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                    <div className="kpi">
                      <div className="kpi-label">Starting price</div>
                      <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{p.starting_price !== null ? `${money(p.starting_price)}${p.price_unit ? ` / ${p.price_unit}` : ''}` : 'On quotation'}</div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-label">Availability</div>
                      <div style={{ fontWeight: 700, marginTop: 10 }}>{AVAIL[p.availability] || 'Made to order'}</div>
                    </div>
                  </div>
                  <div className="row">
                    <Link className="btn" to={`/request-quotation?product=${encodeURIComponent(p.name)}`}>Request a Quotation <ArrowRight size={18} aria-hidden /></Link>
                    <Link className="btn btn-ghost" to="/account/messages">Ask a question</Link>
                  </div>
                  {p.customization?.length > 0 && (
                    <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 22 }}>
                      <h2 style={{ fontSize: 16 }}>What you can customize</h2>
                      {p.customization.map((c) => (
                        <div key={c.label} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                          <CircleCheck size={18} color="var(--red)" style={{ flex: 'none', marginTop: 3 }} aria-hidden />
                          <span><strong>{c.label}:</strong> <span className="muted">{c.value}</span></span>
                        </div>
                      ))}
                    </div>
                  )}
                  {p.uses && (
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 22 }}>
                      <h2 style={{ fontSize: 16, marginBottom: 8 }}>Good for</h2>
                      <p className="muted">{p.uses}</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          );
        }}
      </AsyncView>
    </div>
  );
}
