import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { listGallery } from '../../services/content';
import { GALLERY_CATEGORIES, galleryLabel } from '../../lib/constants';
import { date } from '../../lib/format';

function Lightbox({ project, onClose }) {
  const imgs = [project.cover_image, ...project.images.map((i) => i.image_url)].filter(Boolean);
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  const prev = () => setI((x) => (x - 1 + imgs.length) % imgs.length);
  const next = () => setI((x) => (x + 1) % imgs.length);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgs.length]);

  return (
    <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={project.title} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="row-between">
        <div>
          <div className="label">{galleryLabel(project.category)}</div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>{project.title}</div>
        </div>
        <button className="icon-btn" aria-label="Close" onClick={onClose} autoFocus><X size={22} /></button>
      </div>
      <div className="lightbox-stage">
        {imgs.length > 1 && <button className="icon-btn" aria-label="Previous image" onClick={prev}><ChevronLeft size={22} /></button>}
        <div className="img-wrap">
          {imgs.length ? <img src={imgs[i]} alt={`${project.title}, photo ${i + 1} of ${imgs.length}`} /> : <span className="muted">No photos yet</span>}
        </div>
        {imgs.length > 1 && <button className="icon-btn" aria-label="Next image" onClick={next}><ChevronRight size={22} /></button>}
      </div>
      <div style={{ maxWidth: 860, margin: '0 auto', textAlign: 'center' }} className="stack-sm">
        <span className="muted small">{imgs.length ? `${i + 1} / ${imgs.length}` : ''}{project.completion_date ? ` · Completed ${date(project.completion_date)}` : ''}{project.is_demo ? ' · Demo image' : ''}</span>
        {project.description && <p className="muted">{project.description}</p>}
      </div>
    </motion.div>
  );
}

export default function Gallery() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('all');
  const state = useAsync(() => listGallery(), []);
  const openSlug = params.get('project');
  const open = state.data?.find((p) => p.slug === openSlug);
  const items = useMemo(() => (state.data || []).filter((p) => tab === 'all' || p.category === tab), [state.data, tab]);

  return (
    <>
      <Seo title="Gallery" description="Completed signage, acrylic and display projects by AJZ Signages in Davao City." />
      <section className="container" style={{ paddingTop: 72 }}>
        <div className="label">Our work</div>
        <h1 className="h1">Project Gallery</h1>
        <p className="lead" style={{ marginBottom: 32 }}>Click any project to see more photos.</p>
        <div className="tabs" role="tablist" aria-label="Gallery categories">
          {[{ value: 'all', label: 'All' }, ...GALLERY_CATEGORIES].map((c) => (
            <button key={c.value} role="tab" aria-selected={tab === c.value} onClick={() => setTab(c.value)}>{c.label}</button>
          ))}
        </div>
      </section>
      <section className="container" style={{ padding: '32px 32px 96px' }}>
        <AsyncView state={state} emptyTitle="No projects yet" emptyText="Completed projects will appear here soon.">
          {() =>
            items.length === 0 ? (
              <p className="muted">No projects in this category yet.</p>
            ) : (
              <div className="mosaic" style={{ gridAutoRows: 260 }}>
                {items.map((g, i) => (
                  <button key={g.id} className={`tile ${i % 5 === 0 ? 'tall' : ''}`} onClick={() => setParams({ project: g.slug })} aria-label={`Open ${g.title}`}>
                    {g.cover_image ? <img src={g.cover_image} alt="" loading="lazy" decoding="async" /> : null}
                    {g.is_demo && <span className="demo-tag">Demo image</span>}
                    <span className="tile-caption">
                      <span className="label" style={{ display: 'block' }}>{galleryLabel(g.category)}</span>
                      <span style={{ display: 'block', fontSize: 19, fontWeight: 700, marginTop: 6 }}>{g.title}</span>
                    </span>
                  </button>
                ))}
              </div>
            )
          }
        </AsyncView>
      </section>
      <AnimatePresence>{open && <Lightbox key={open.id} project={open} onClose={() => setParams({})} />}</AnimatePresence>
    </>
  );
}
