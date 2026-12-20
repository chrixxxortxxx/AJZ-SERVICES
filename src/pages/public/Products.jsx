import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { listProducts, listCategories } from '../../services/products';
import ProductCard from './ProductCard';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const cat = params.get('category') || 'all';
  const [q, setQ] = useState('');
  const state = useAsync(async () => {
    const [products, categories] = await Promise.all([listProducts(), listCategories()]);
    return { products, categories };
  }, []);

  const filtered = useMemo(() => {
    if (!state.data) return [];
    const term = q.trim().toLowerCase();
    return state.data.products.filter(
      (p) => (cat === 'all' || p.category?.slug === cat) && (!term || `${p.name} ${p.description} ${p.category?.name}`.toLowerCase().includes(term)),
    );
  }, [state.data, cat, q]);

  return (
    <>
      <Seo title="Products & Services" description="3D lettering, LED and neon signs, acrylic nameplates, plaques, displays, stickers and printing, made to order in Davao City." />
      <section className="page-hero">
        <div className="container row-between" style={{ alignItems: 'flex-end' }}>
          <div style={{ maxWidth: 680 }}>
            <div className="label">Catalog</div>
            <h1>Products &amp; Services</h1>
            <p className="lead">Signage, acrylic work and printing, all made to order. Prices depend on size and materials; request a quotation for an exact figure.</p>
          </div>
          <label className="search" style={{ flex: '0 1 360px' }}>
            <Search size={18} color="var(--muted)" aria-hidden />
            <span className="sr-only">Search products</span>
            <input type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
      </section>
      <section className="container" style={{ padding: '32px 32px 96px' }}>
        <AsyncView state={state} empty={() => false}>
          {({ categories }) => (
            <>
              <div className="seg" role="group" aria-label="Filter by category" style={{ marginBottom: 24 }}>
                {[{ slug: 'all', name: 'All' }, ...categories].map((c) => (
                  <button key={c.slug} aria-pressed={cat === c.slug} onClick={() => setParams(c.slug === 'all' ? {} : { category: c.slug })}>
                    {c.name}
                  </button>
                ))}
              </div>
              <p className="muted small" style={{ marginBottom: 20 }} aria-live="polite">{filtered.length} products</p>
              {filtered.length === 0 ? (
                <p className="muted">No products match your search.</p>
              ) : (
                <div className="grid-3" style={{ gap: 20 }}>
                  {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              )}
            </>
          )}
        </AsyncView>
      </section>
    </>
  );
}
