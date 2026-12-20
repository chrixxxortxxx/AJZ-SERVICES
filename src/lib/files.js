import { supabase, friendlyError } from './supabase';
import { bytes } from './format';

export const extOf = (name) => (String(name || '').match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
export const isImageFile = (f) => /^image\//.test(f?.type || f?.file_type || '') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extOf(f?.name || f?.file_name));
export const isPdf = (f) => (f?.type || f?.file_type) === 'application/pdf' || extOf(f?.name || f?.file_name) === 'pdf';
export const isCorel = (f) => extOf(f?.name || f?.file_name) === 'cdr';

/** Validate a list of File objects against a rule from FILE_RULES. Returns { ok, error }. */
export function validateFiles(files, rule, alreadyCount = 0) {
  const list = Array.from(files || []);
  if (alreadyCount + list.length > rule.maxFiles) {
    return { ok: false, error: `You can attach up to ${rule.maxFiles} file${rule.maxFiles > 1 ? 's' : ''}.` };
  }
  for (const f of list) {
    const ext = extOf(f.name || (f.type === 'image/png' ? 'x.png' : ''));
    if (!rule.extensions.includes(ext)) return { ok: false, error: `${f.name || 'This file'} is not a supported file type.` };
    if (f.size > rule.maxBytes) return { ok: false, error: `${f.name} is larger than ${bytes(rule.maxBytes)}.` };
    if (f.size === 0) return { ok: false, error: `${f.name} is empty.` };
  }
  return { ok: true, error: '' };
}

/** Safe storage key: keeps the extension, strips anything unusual from the name. */
export function storageName(file) {
  const ext = extOf(file.name) || 'bin';
  const base = String(file.name || 'file')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .slice(0, 60) || 'file';
  const rand = crypto.randomUUID().slice(0, 8);
  return `${rand}-${base}.${ext}`;
}

/** Upload one file to a bucket under a folder path. Returns { path, name, type, size }. */
export async function uploadFile(bucket, folder, file) {
  const path = `${folder.replace(/\/$/, '')}/${storageName(file)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'application/octet-stream',
  });
  if (error) throw new Error(friendlyError(error));
  return { path, name: file.name || 'file', type: file.type || null, size: file.size };
}

export async function uploadPublicImage(bucket, folder, file) {
  const up = await uploadFile(bucket, folder, file);
  const { data } = supabase.storage.from(bucket).getPublicUrl(up.path);
  return { ...up, url: data.publicUrl };
}

export async function removeFiles(bucket, paths) {
  const list = paths.filter(Boolean);
  if (!list.length) return;
  await supabase.storage.from(bucket).remove(list);
}

/** Short-lived link for a private file. */
export async function signedUrl(bucket, path, seconds = 600, download = false) {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds, download ? { download: true } : undefined);
  if (error) return null;
  return data.signedUrl;
}
