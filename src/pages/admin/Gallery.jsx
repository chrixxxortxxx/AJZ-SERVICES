import { useState } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Modal from '../../components/common/Modal';
import ImageField, { ImageList } from '../../components/forms/ImageField';
import { AsyncView, FormError } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { GALLERY_CATEGORIES, galleryLabel } from '../../lib/constants';
import { date, slugify } from '../../lib/format';

function Editor({ project, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    title: project?.title || '', slug: project?.slug || '', category: project?.category || 'signage_branding', description: project?.description || '',
    completion_date: project?.completion_date || '', is_featured: project?.is_featured || false, is_published: project?.is_published ?? true,
    is_demo: project?.is_demo || false, sort_order: project?.sort_order ?? 0,
    cover: { url: project?.cover_image || null, path: project?.cover_path || null },
    images: (project?.images || []).sort((a, b) => a.display_order - b.display_order),
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async () => {
    const slug = slugify(f.slug || f.title);
    if (!f.title.trim()) return setError('Enter a project title.');
    if (!f.cover.url) return setError('Add a cover photo.');
    setBusy(true);
    setError('');
    try {
      const row = { title: f.title.trim(), slug, category: f.category, description: f.description.trim(), completion_date: f.completion_date || null, is_featured: f.is_featured, is_published: f.is_published, is_demo: f.is_demo, sort_order: Number(f.sort_order) || 0, cover_image: f.cover.url, cover_path: f.cover.path };
      const saved = unwrap(project ? await supabase.from('gallery_projects').update(row).eq('id', project.id).select().single() : await supabase.from('gallery_projects').insert(row).select().single());
      unwrap(await supabase.from('gallery_images').delete().eq('project_id', saved.id));
      if (f.images.length) unwrap(await supabase.from('gallery_images').insert(f.images.map((im, i) => ({ project_id: saved.id, image_url: im.image_url, file_path: im.file_path, display_order: i }))));
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={project ? `Edit ${project.title}` : 'Upload project'} onClose={onClose} wide>
      <div className="form-grid">
        <label className="field">Project title<input value={f.title} maxLength={160} onChange={(e) => setF({ ...f, title: e.target.value, slug: project ? f.slug : slugify(e.target.value) })} /></label>
        <label className="field">Category<select value={f.category} onChange={set('category')}>{GALLERY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
        <label className="field">Completion date <span className="opt">Optional</span><input type="date" value={f.completion_date} onChange={set('completion_date')} /></label>
        <label className="field">Sort order<input type="number" value={f.sort_order} onChange={set('sort_order')} /></label>
      </div>
      <label className="field">Description<textarea rows={3} value={f.description} onChange={set('description')} /></label>
      <div className="form-grid">
        <ImageField label="Cover photo" bucket="gallery-images" folder="projects" value={f.cover} onChange={(cover) => setF({ ...f, cover })} />
        <ImageList bucket="gallery-images" folder="projects" items={f.images} onChange={(images) => setF({ ...f, images })} />
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={f.is_published} onChange={set('is_published')} /> Published</label>
        <label className="check"><input type="checkbox" checked={f.is_featured} onChange={set('is_featured')} /> Featured on home page</label>
        <label className="check"><input type="checkbox" checked={f.is_demo} onChange={set('is_demo')} /> Demonstration image (labelled "Demo image" on the site)</label>
      </div>
      <p className="muted xs">Only real AJZ project photos should be shown as completed work. Tick "Demonstration image" for anything else.</p>
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save project'}</button>
    </Modal>
  );
}

export default function Gallery() {
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const state = useAsync(async () => {
    const rows = unwrap(await supabase.from('gallery_projects').select('*, images:gallery_images(*)').order('sort_order').order('created_at', { ascending: false }));
    return rows;
  }, []);
  const remove = async (p) => {
    if (!window.confirm(`Delete ${p.title}?`)) return;
    const { error } = await supabase.from('gallery_projects').delete().eq('id', p.id);
    if (error) toast(error.message, 'error');
    else state.reload();
  };
  return (
    <>
      <Seo title="Gallery" noindex />
      <div className="page-title">
        <div><div className="muted small">Projects shown on the Gallery page.</div><h1>Gallery</h1></div>
        <button className="btn" onClick={() => setEdit({})}><Plus size={18} aria-hidden /> Upload project</button>
      </div>
      <AsyncView state={state} emptyTitle="No projects yet" emptyText="Upload your first completed project.">
        {(rows) => (
          <div className="grid-3">
            {rows.map((p) => (
              <article key={p.id} className="product-card">
                <div className="media">{p.cover_image && <img src={p.cover_image} alt="" loading="lazy" />}{p.is_demo && <span className="demo-tag">Demo image</span>}</div>
                <div className="body">
                  <span className="label">{galleryLabel(p.category)}</span>
                  <h3>{p.title}</h3>
                  <span className="muted small">{p.images.length} extra photo{p.images.length === 1 ? '' : 's'}{p.completion_date ? ` · ${date(p.completion_date)}` : ''}</span>
                  <span className="row">{p.is_published ? <span className="badge badge-success">Published</span> : <span className="badge">Hidden</span>}{p.is_featured && <span className="badge badge-accent">Featured</span>}</span>
                  <div className="actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}><Pencil size={14} aria-hidden /> Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(p)}><Trash2 size={14} aria-hidden /> Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </AsyncView>
      {edit && <Editor project={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => { toast('Project saved.'); state.reload(); }} />}
    </>
  );
}
