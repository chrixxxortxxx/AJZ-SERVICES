const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });

export const money = (n) => (n === null || n === undefined || n === '' ? '—' : peso.format(Number(n)));

export const date = (d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  d ? new Date(d).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', ...opts }) : '—';

export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

export const time = (d) => (d ? new Date(d).toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }) : '');

export function relative(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} d ago`;
  return date(d);
}

export function bytes(n) {
  if (!n && n !== 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const initials = (name) =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** Settings values may be null; show a clear placeholder instead of inventing data. */
export const orPlaceholder = (v, label) => (v === null || v === undefined || v === '' ? `[${label}]` : v);

/** Split plain text into paragraphs for safe rendering (no HTML is interpreted). */
export const paragraphs = (text) =>
  String(text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim());
export const isPhone = (s) => /^[0-9+()\-\s]{7,20}$/.test(String(s || '').trim());

/** WhatsApp click-to-chat link from a PH number like 0917 123 4567 or +63 917… */
export function waLink(number) {
  if (!number) return null;
  let d = String(number).replace(/\D/g, '');
  if (d.startsWith('0')) d = `63${d.slice(1)}`;
  return d.length >= 10 ? `https://wa.me/${d}` : null;
}

export const telLink = (number) => (number ? `tel:${String(number).replace(/[^\d+]/g, '')}` : null);
