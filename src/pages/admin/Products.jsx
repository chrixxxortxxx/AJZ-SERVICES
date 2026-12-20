import { useState } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Modal from '../../components/common/Modal';
import ImageField, { ImageList } from '../../components/forms/ImageField';
import { AsyncView, FormError } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase, unwrap } from '../../lib/supabase';
import { listProducts, listCategories } from '../../services/products';
import { money, slugify } from '../../lib/format';

function Editor({ product, categories, onClose, onSaved }) {
  const { isAdmin } = useAuth();
  const [f, setF] = useState(() => ({
    name: product?.name || '', slug: product?.slug || '', category_id: product?.category_id || categories[0]?.id || '',
    description: product?.description || '', uses: product?.uses || '', customization: product?.customization || [],
    starting_price: product?.starting_price ?? '', price_unit: product?.price_unit || '', availability: product?.availability || 'made_to_order',
    featured: product?.featured || false, is_active: product?.is_active ?? true, sort_order: product?.sort_order ?? 0,
    image: { url: product?.image_url || null, path: product?.image_path || null },
    images: (product?.images || []).sort((a, b) => a.display_order - b.display_order),
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async () => {
    const slug = slugify(f.slug || f.name);
    if (!f.name.trim()) return setError('Enter a product name.');
    if (!slug) return setError('Enter a valid web address (slug).');
    if (f.starting_price !== '' && Number(f.starting_price) < 0) return setError('Price cannot be negative.');
    setBusy(true);
    setError('');
    try {
      const row = {
        name: f.name.trim(), slug, category_id: f.category_id || null, description: f.description.trim(), uses: f.uses.trim(),
        customization: f.customization.filter((c) => c.label.trim() && c.value.trim()), price_unit: f.price_unit.trim() || null,
        availability: f.availability, featured: f.featured, is_active: f.is_active, sort_order: Number(f.sort_order) || 0,
        image_url: f.image.url, image_path: f.image.path,
      };
      if (isAdmin) row.starting_price = f.starting_price === '' ? null : Number(f.starting_price);
      const saved = unwrap(product ? await supabase.from('products').update(row).eq('id', product.id).select().single() : await supabase.from('products').insert(row).select().single());
      unwrap(await supabase.from('product_images').delete().eq('product_id', saved.id));
      if (f.images.length) unwrap(await supabase.from('product_images').insert(f.images.map((im, i) => ({ product_id: saved.id, image_url: im.image_url, file_path: im.file_path, display_order: i }))));
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={product ? `Edit ${product.name}` : 'Add product'} onClose={onClose} wide>
      <div className="form-grid">
        <label className="field">Name<input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value, slug: product ? f.slug : slugify(e.target.value) })} /></label>
        <label className="field">Web address<input value={f.slug} onChange={set('slug')} /><span className="hint">/products/{slugify(f.slug || f.name)}</span></label>
        <label className="field">Category<select value={f.category_id} onChange={set('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field">Availability<select value={f.availability} onChange={set('availability')}><option value="made_to_order">Made to order</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select></label>
        <label className="field">Starting price (₱) <span className="opt">{isAdmin ? 'Optional' : 'Owner only'}</span><input type="number" min="0" step="0.01" value={f.starting_price} disabled={!isAdmin} onChange={set('starting_price')} /></label>
        <label className="field">Price unit <span className="opt">Optional</span><input value={f.price_unit} placeholder="per letter, per piece, per sq ft" onChange={set('price_unit')} /></label>
      </div>
      <label className="field">Description<textarea rows={3} value={f.description} onChange={set('description')} /></label>
      <label className="field">Good for<input value={f.uses} onChange={set('uses')} placeholder="Storefronts, offices, events" /></label>
      <div className="field">
        <span>What customers can customize</span>
        {f.customization.map((c, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
            <input className="input" style={{ width: 160 }} value={c.label} placeholder="Material" aria-label="Option name" onChange={(e) => setF({ ...f, customization: f.customization.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
            <input className="input grow" value={c.value} placeholder="Acrylic, PVC or stainless" aria-label="Option values" onChange={(e) => setF({ ...f, customization: f.customization.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
            <button type="button" className="icon-btn" aria-label="Remove option" onClick={() => setF({ ...f, customization: f.customization.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
          </div>
        ))}
        <button type="button" className="link-btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, customization: [...f.customization, { label: '', value: '' }] })}><Plus size={14} aria-hidden /> Add option</button>
      </div>
      <div className="form-grid">
        <ImageField label="Main photo" bucket="product-images" folder="products" value={f.image} onChange={(image) => setF({ ...f, image })} />
        <ImageList bucket="product-images" folder="products" items={f.images} onChange={(images) => setF({ ...f, images })} />
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Featured on home page</label>
        <label className="check"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Published</label>
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center' }}>Sort order<input type="number" style={{ width: 90 }} value={f.sort_order} onChange={set('sort_order')} /></label>
      </div>
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save product'}</button>
    </Modal>
  );
}

function Categories({ categories, reload }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const add = async () => {
    if (!name.trim()) return;
    const { error } = await supabase.from('product_categories').insert({ name: name.trim(), slug: slugify(name), sort_order: categories.length + 1 });
    if (error) toast(error.message, 'error');
    else {
      setName('');
      reload();
    }
  };
  const rename = async (c) => {
    const n = window.prompt('Category name', c.name);
    if (!n || n === c.name) return;
    const { error } = await supabase.from('product_categories').update({ name: n.trim() }).eq('id', c.id);
    if (error) toast(error.message, 'error');
    else reload();
  };
  return (
    <section className="card">
      <h2>Categories</h2>
      <div className="row">
        {categories.map((c) => <button key={c.id} className="btn btn-ghost btn-sm" onClick={() => rename(c)} title="Rename">{c.name} <Pencil size={14} aria-hidden /></button>)}
      </div>
      <div className="row"><input className="input" style={{ maxWidth: 280 }} placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} aria-label="New category name" /><button className="btn btn-sm" onClick={add}>Add category</button></div>
    </section>
  );
}

export default function Products() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const state = useAsync(async () => {
    const [products, categories] = await Promise.all([listProducts({ includeInactive: true }), listCategories()]);
    return { products, categories };
  }, []);

  const toggle = async (p, k) => {
    state.setData((d) => ({ ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, [k]: !x[k] } : x)) }));
    const { error } = await supabase.from('products').update({ [k]: !p[k] }).eq('id', p.id);
    if (error) {
      toast(error.message, 'error');
      state.reload();
    }
  };
  const remove = async (p) => {
    if (!window.confirm(`Delete ${p.name}? Unpublishing keeps it but hides it from the site.`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) toast(error.message, 'error');
    else state.reload();
  };

  return (
    <>
      <Seo title="Products" noindex />
      <div className="page-title">
        <div><div className="muted small">Catalog shown on Products &amp; Services. Prices are set by the owner.</div><h1>Products</h1></div>
        <button className="btn" onClick={() => setEdit({})}><Plus size={18} aria-hidden /> Add product</button>
      </div>
      <AsyncView state={state} empty={() => false}>
        {({ products, categories }) => (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col" className="num">Starting price</th><th scope="col">Featured</th><th scope="col">Published</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <th scope="row"><span className="row" style={{ flexWrap: 'nowrap' }}>{p.image_url ? <img src={p.image_url} alt="" width="44" height="44" style={{ objectFit: 'cover' }} /> : <span className="file-ext" style={{ background: 'var(--border)' }}>—</span>}{p.name}</span></th>
                      <td className="muted">{p.category?.name}</td>
                      <td className="num">{p.starting_price !== null ? money(p.starting_price) : <span className="muted">Not set</span>}</td>
                      <td><input type="checkbox" checked={p.featured} onChange={() => toggle(p, 'featured')} aria-label={`Feature ${p.name}`} style={{ accentColor: 'var(--red)', width: 18, height: 18 }} /></td>
                      <td><input type="checkbox" checked={p.is_active} onChange={() => toggle(p, 'is_active')} aria-label={`Publish ${p.name}`} style={{ accentColor: 'var(--red)', width: 18, height: 18 }} /></td>
                      <td><span className="row" style={{ flexWrap: 'nowrap' }}>
                        <button className="icon-btn" aria-label={`Edit ${p.name}`} onClick={() => setEdit(p)}><Pencil size={16} /></button>
                        {isAdmin && <button className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => remove(p)}><Trash2 size={16} /></button>}
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Categories categories={categories} reload={state.reload} />
            {edit && <Editor product={edit.id ? edit : null} categories={categories} onClose={() => setEdit(null)} onSaved={() => { toast('Product saved.'); state.reload(); }} />}
          </>
        )}
      </AsyncView>
    </>
  );
}
