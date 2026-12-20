import { supabase, unwrap } from '../lib/supabase';

export async function listGallery({ featured, limit } = {}) {
  let q = supabase.from('gallery_projects').select('*, images:gallery_images(id, image_url, display_order)').eq('is_published', true).order('sort_order').order('completion_date', { ascending: false, nullsFirst: false });
  if (featured) q = q.eq('is_featured', true);
  if (limit) q = q.limit(limit);
  const rows = unwrap(await q);
  return rows.map((r) => ({ ...r, images: (r.images || []).sort((a, b) => a.display_order - b.display_order) }));
}

export async function listArticles({ limit, categorySlug, search } = {}) {
  let q = supabase.from('articles').select('id, title, slug, excerpt, cover_image, published_at, category:article_categories(id, name, slug)').eq('status', 'published').order('published_at', { ascending: false });
  if (limit) q = q.limit(limit);
  if (search) q = q.or(`title.ilike.%${search.replace(/[%,()]/g, ' ')}%,excerpt.ilike.%${search.replace(/[%,()]/g, ' ')}%`);
  const rows = unwrap(await q);
  return categorySlug ? rows.filter((r) => r.category?.slug === categorySlug) : rows;
}

export async function getArticle(slug) {
  return unwrap(await supabase.from('articles').select('*, category:article_categories(id, name, slug)').eq('slug', slug).eq('status', 'published').maybeSingle());
}

export async function listArticleCategories() {
  return unwrap(await supabase.from('article_categories').select('*').order('name'));
}

export async function listApprovedReviews(limit = 6) {
  return unwrap(await supabase.from('reviews').select('id, display_name, product_name, rating, body, created_at').eq('status', 'approved').order('created_at', { ascending: false }).limit(limit));
}
