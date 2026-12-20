import { supabase, unwrap } from '../lib/supabase';

export async function listCategories() {
  return unwrap(await supabase.from('product_categories').select('*').order('sort_order'));
}

export async function listProducts({ featured, includeInactive = false } = {}) {
  let q = supabase.from('products').select('*, category:product_categories(id, name, slug), images:product_images(id, image_url, display_order)').order('sort_order').order('name');
  if (!includeInactive) q = q.eq('is_active', true);
  if (featured) q = q.eq('featured', true);
  return unwrap(await q);
}

export async function getProduct(slug) {
  const row = unwrap(
    await supabase.from('products').select('*, category:product_categories(id, name, slug), images:product_images(id, image_url, file_path, display_order)').eq('slug', slug).maybeSingle(),
  );
  if (row) row.images = (row.images || []).sort((a, b) => a.display_order - b.display_order);
  return row;
}

/** All image URLs for a product, main image first. */
export const productImages = (p) => [p?.image_url, ...(p?.images || []).map((i) => i.image_url)].filter(Boolean);
