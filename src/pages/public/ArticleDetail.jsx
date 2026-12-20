import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { getArticle, listArticles } from '../../services/content';
import { date, paragraphs } from '../../lib/format';

export default function ArticleDetail() {
  const { slug } = useParams();
  const state = useAsync(async () => {
    const article = await getArticle(slug);
    if (!article) return null;
    const all = await listArticles({ limit: 12 });
    const related = all.filter((a) => a.id !== article.id && (!article.category || a.category?.id === article.category.id)).slice(0, 3);
    return { article, related };
  }, [slug]);

  return (
    <div className="container" style={{ padding: '40px 32px 96px' }}>
      <AsyncView state={state} empty={(d) => !d} emptyTitle="Article not found">
        {({ article: a, related }) => (
          <>
            <Seo title={a.title} description={a.excerpt} image={a.cover_image} />
            <Link to="/articles" className="row muted small" style={{ textDecoration: 'none', marginBottom: 28 }}><ChevronLeft size={16} aria-hidden /> All articles</Link>
            <article className="stack-lg" style={{ maxWidth: 820 }}>
              <div className="muted small">{a.category?.name ? `${a.category.name} · ` : ''}{date(a.published_at)}</div>
              <h1 style={{ fontSize: 'clamp(34px, 4.5vw, 56px)' }}>{a.title}</h1>
              {a.excerpt && <p className="lead">{a.excerpt}</p>}
              {a.cover_image && <img className="cover" src={a.cover_image} alt="" />}
              {/* Content is plain text split into paragraphs; no HTML from the database is rendered. */}
              <div className="prose">{paragraphs(a.content).map((p, i) => <p key={i} style={{ whiteSpace: 'pre-wrap' }}>{p}</p>)}</div>
            </article>
            {related.length > 0 && (
              <section style={{ marginTop: 72, borderTop: '1px solid var(--border)', paddingTop: 40 }}>
                <h2 style={{ fontSize: 24, marginBottom: 24 }}>Related articles</h2>
                <div className="grid-3">
                  {related.map((r) => (
                    <Link key={r.id} to={`/articles/${r.slug}`} className="article-card">
                      {r.cover_image ? <img className="cover" src={r.cover_image} alt="" loading="lazy" /> : <div className="cover-empty">AJZ Signages</div>}
                      <h3 style={{ fontSize: 18 }}>{r.title}</h3>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </AsyncView>
    </div>
  );
}
