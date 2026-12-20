import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { siteUrl } from '../../lib/supabase';
import { useSettings } from '../../contexts/SettingsContext';

function setMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Page title, description, Open Graph and canonical link. */
export default function Seo({ title, description, image, noindex = false }) {
  const { pathname } = useLocation();
  const { s } = useSettings();
  const seo = s('seo', {});
  const site = s('business_name', 'AJZ Signages Making Services');

  useEffect(() => {
    const fullTitle = title ? `${title} | AJZ Signages` : seo.title || site;
    const desc = description || seo.description || '';
    document.title = fullTitle;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', siteUrl + pathname);
    if (image) setMeta('property', 'og:image', image);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = siteUrl + pathname;
  }, [title, description, image, noindex, pathname, seo.title, seo.description, site]);

  return null;
}
