import { useState } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Modal from '../../components/common/Modal';
import ImageField from '../../components/forms/ImageField';
import { AsyncView, FormError } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { date, slugify } from '../../lib/format';

function Editor({ article, categories, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    title: article?.title || '', slug: article?.slug || '', excerpt: article?.excerpt || '', content: article?.content || '',
    category_id: article?.category_id || '', status: article?.status || 'draft',
    published_at: article?.published_at ? article.published_at.slice(0, 16) : '',
    cover: { url: article?.cover_image || null, path: article?.cover_path || null },
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (status) => {
    const slug = slugify(f.slug || f.title);
    if (!f.title.trim()) return setError('Enter a title.');
    if (status === 'published' && f.content.trim().length < 20) return setError('Write the article before publishing.');
    setBusy(true);
    setError('');
    try {
      const row = {
        title: f.title.trim(), slug, excerpt: f.excerpt.trim(), content: f.content, category_id: f.category_id || null, status,
        published_at: status === 'published' ? (f.published_at ? new Date(f.published_at).toISOString() : article?.published_at || new Date().toISOString()) : null,
        cover_image: f.cover.url, cover_path: f.cover.path,
      };
      unwrap(article ? await supabase.from('articles').update(row).eq('id', article.id) : await supabase.from('articles').insert(row));
      onSaved(status);
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={article ? 'Edit article' : 'New article'} onClose={onClose} wide>
      <div className="form-grid">
        <label className="field">Title<input value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value, slug: article ? f.slug : slugify(e.target.value) })} /></label>
        <label className="field">Web address<input value={f.slug} onChange={set('slug')} /><span className="hint">/articles/{slugify(f.slug || f.title)}</span></label>
        <label className="field">Category<select value={f.category_id} onChange={set('category_id')}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field">Publish date <span className="opt">Optional, can be in the future</span><input type="datetime-local" value={f.published_at} onChange={set('published_at')} /></label>
      </div>
      <label className="field">Short summary<input value={f.excerpt} maxLength={300} onChange={set('excerpt')} /></label>
      <label className="field">Article text<textarea rows={12} value={f.content} onChange={set('content')} /><span className="hint">Plain text. Leave a blank line between paragraphs.</span></label>
      <ImageField label="Cover image" bucket="article-images" folder="articles" value={f.cover} onChange={(cover) => setF({ ...f, cover })} aspect="16 / 10" />
      <FormError>{error}</FormError>
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => save('published')}>Publish</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => save('draft')}>Save as draft</button>
      </div>
    </Modal>
  );
}

export default function Articles() {
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const [newCat, setNewCat] = useState('');
  const state = useAsync(async () => {
    const [articles, categories] = await Promise.all([
      supabase.from('articles').select('*, category:article_categories(name)').order('created_at', { ascending: false }),
      supabase.from('article_categories').select('*').order('name'),
    ]);
    return { articles: unwrap(articles), categories: unwrap(categories) };
  }, []);

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}"?`)) return;
    const { error } = await supabase.from('articles').delete().eq('id', a.id);
    if (error) toast(error.message, 'error');
    else state.reload();
  };
  const addCat = async () => {
    if (!newCat.trim()) return;
    const { error } = await supabase.from('article_categories').insert({ name: newCat.trim(), slug: slugify(newCat) });
    if (error) toast(error.message, 'error');
    else {
      setNewCat('');
      state.reload();
    }
  };
  const removeCat = async (c) => {
    if (!window.confirm(`Delete the category "${c.name}"? Articles keep their content.`)) return;
    const { error } = await supabase.from('article_categories').delete().eq('id', c.id);
    if (error) toast(error.message, 'error');
    else state.reload();
  };

  return (
    <>
      <Seo title="Articles" noindex />
      <div className="page-title">
        <div><div className="muted small">Guides and news shown on the Articles page.</div><h1>Articles</h1></div>
        <button className="btn" onClick={() => setEdit({})}><Plus size={18} aria-hidden /> New article</button>
      </div>
      <AsyncView state={state} empty={() => false}>
        {({ articles, categories }) => (
          <>
            {articles.length === 0 ? <p className="muted">No articles yet.</p> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">Title</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Published</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {articles.map((a) => (
                      <tr key={a.id}>
                        <th scope="row">{a.title}</th>
                        <td className="muted">{a.category?.name || '—'}</td>
                        <td>{a.status === 'published' ? <span className="badge badge-success">{new Date(a.published_at) > new Date() ? 'Scheduled' : 'Published'}</span> : <span className="badge">Draft</span>}</td>
                        <td className="muted">{a.published_at ? date(a.published_at) : '—'}</td>
                        <td><span className="row" style={{ flexWrap: 'nowrap' }}>
                          <button className="icon-btn" aria-label={`Edit ${a.title}`} onClick={() => setEdit(a)}><Pencil size={16} /></button>
                          <button className="icon-btn" aria-label={`Delete ${a.title}`} onClick={() => remove(a)}><Trash2 size={16} /></button>
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <section className="card">
              <h2>Categories</h2>
              <div className="row">{categories.map((c) => <span key={c.id} className="badge badge-neutral" style={{ gap: 8 }}>{c.name}<button className="link-btn xs" aria-label={`Delete ${c.name}`} onClick={() => removeCat(c)}>×</button></span>)}</div>
              <div className="row"><input className="input" style={{ maxWidth: 280 }} placeholder="New category" value={newCat} onChange={(e) => setNewCat(e.target.value)} aria-label="New category name" /><button className="btn btn-sm" onClick={addCat}>Add</button></div>
            </section>
            {edit && <Editor article={edit.id ? edit : null} categories={categories} onClose={() => setEdit(null)} onSaved={(s) => { toast(s === 'published' ? 'Article published.' : 'Draft saved.'); state.reload(); }} />}
          </>
        )}
      </AsyncView>
    </>
  );
}
