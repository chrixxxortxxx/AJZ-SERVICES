// Writes public/sitemap.xml with the static pages plus published products, gallery projects and articles.
// Usage: SITE_URL=https://yourdomain.com node --env-file=.env.local scripts/generate-sitemap.mjs
import { writeFileSync } from 'node:fs';

const site = (process.env.SITE_URL || process.env.VITE_SITE_URL || '').replace(/\/$/, '');
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!site || !url || !key) {
  console.error('Set SITE_URL, VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  process.exit(1);
}

async function rows(path) {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const pages = ['/', '/about', '/products', '/gallery', '/articles', '/faq', '/contact', '/request-quotation', '/privacy'];
const [products, articles] = await Promise.all([
  rows('products?select=slug,updated_at&is_active=eq.true'),
  rows('articles?select=slug,updated_at&status=eq.published'),
]);
const entries = [
  ...pages.map((p) => ({ loc: site + p })),
  ...products.map((p) => ({ loc: `${site}/products/${p.slug}`, lastmod: p.updated_at })),
  ...articles.map((a) => ({ loc: `${site}/articles/${a.slug}`, lastmod: a.updated_at })),
];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
  .map((e) => `  <url><loc>${e.loc}</loc>${e.lastmod ? `<lastmod>${e.lastmod.slice(0, 10)}</lastmod>` : ''}</url>`)
  .join('\n')}\n</urlset>\n`;
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
writeFileSync(new URL('../public/robots.txt', import.meta.url), `User-agent: *\nAllow: /\nDisallow: /account\nDisallow: /admin\nDisallow: /login\nDisallow: /register\nDisallow: /reset-password\n\nSitemap: ${site}/sitemap.xml\n`);
console.log(`Wrote ${entries.length} URLs to public/sitemap.xml`);
