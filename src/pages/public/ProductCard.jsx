import { Link } from 'react-router-dom';
import { money } from '../../lib/format';

export default function ProductCard({ product: p, compact = false }) {
  return (
    <article className="product-card">
      <div className="media">
        {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" /> : <span>Photo coming soon</span>}
        {p.featured && !compact && <span className="featured-tag">FEATURED</span>}
      </div>
      <div className="body">
        <div className="muted xs" style={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>{p.category?.name}</div>
        <h3>{p.name}</h3>
        {compact ? (
          <p className="muted small" style={{ flex: 1 }}>{p.description}</p>
        ) : (
          <div className="muted small">
            {p.starting_price !== null ? <>Starting at <strong style={{ color: 'var(--white)' }}>{money(p.starting_price)}</strong>{p.price_unit ? ` / ${p.price_unit}` : ''}</> : 'Price on quotation'}
          </div>
        )}
        <div className="actions">
          <Link className="btn btn-ghost btn-sm" to={`/products/${p.slug}`}>View Details</Link>
          <Link className="btn btn-sm" to={`/request-quotation?product=${encodeURIComponent(p.name)}`}>Get Quote</Link>
        </div>
      </div>
    </article>
  );
}
