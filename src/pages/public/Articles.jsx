import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { listArticles, listArticleCategories } from '../../services/content';
import { date } from '../../lib/format';

export default function Articles() {
  const [params, setParams] = useSearchParams();
  const cat = params.get('category') || '';
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const cats = useAsync(() => listArticleCategories(), []);
  const state = useAsync(() => listArticles({ categorySlug: cat || undefined, search: applied || undefined }), [cat, applied]);

  return (
    <>
      <Seo title="Articles" description="Signage guides, materials tips and shop news from AJZ Signages." />
      <section className="container split" style={{ padding: '72px 32px 96px', gap: 56 }}>
        <div className="main-col">
          <div>
            <div className="label">Articles</div>
            <h1 className="h1">Signage guides &amp; shop news</h1>
          </div>
          <AsyncView state={state} emptyTitle="No articles found" emptyText={applied || cat ? 'Try another search or category.' : 'Articles will appear here once published.'}>
            {(rows) => (
              <div className="grid-2" style={{ gap: 32 }}>
                {rows.map((a) => (
                  <Link key={a.id} to={`/articles/${a.slug}`} className="article-card">
                    {a.cover_image ? <img className="cover" src={a.cover_image} alt="" loading="lazy" /> : <div className="cover-empty">AJZ Signages</div>}
                    <span className="muted small">{a.category?.name ? `${a.category.name} · ` : ''}{date(a.published_at)}</span>
                    <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: 0, lineHeight: 1.3 }}>{a.title}</h2>
                    <p className="muted">{a.excerpt}</p>
                  </Link>
                ))}
              </div>
            )}
          </AsyncView>
        </div>
        <aside className="side-col" style={{ flex: '1 1 260px', maxWidth: 360 }}>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setApplied(search.trim());
            }}
          >
            <label className="search">
              <Search size={18} color="var(--muted)" aria-hidden />
              <span className="sr-only">Search articles</span>
              <input type="search" placeholder="Search articles" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => setApplied(search.trim())} />
            </label>
          </form>
          <div>
            <h2 style={{ fontSize: 14, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>Categories</h2>
            <nav className="stack-sm" aria-label="Article categories">
              <button className="link-btn" style={{ color: cat ? 'var(--muted)' : 'var(--white)', textAlign: 'left' }} onClick={() => setParams({})}>All</button>
              {(cats.data || []).map((c) => (
                <button key={c.id} className="link-btn" style={{ color: cat === c.slug ? 'var(--white)' : 'var(--muted)', textAlign: 'left' }} onClick={() => setParams({ category: c.slug })}>{c.name}</button>
              ))}
            </nav>
          </div>
          <div className="card">
            <h2 style={{ fontSize: 20 }}>Have a sign in mind?</h2>
            <p className="muted small">Send us the size and design and we will prepare a quotation.</p>
            <Link className="btn" to="/request-quotation">Request a Quotation</Link>
          </div>
        </aside>
      </section>
    </>
  );
}
