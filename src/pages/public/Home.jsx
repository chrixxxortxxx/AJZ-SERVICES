import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, PenTool, Layers, ClipboardCheck, MapPin, MessageCircle, Star } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Reveal from '../../components/common/Reveal';
import { useSettings } from '../../contexts/SettingsContext';
import { useAsync } from '../../hooks/useAsync';
import { listProducts } from '../../services/products';
import { listGallery, listArticles, listApprovedReviews } from '../../services/content';
import { galleryLabel } from '../../lib/constants';
import { date, waLink } from '../../lib/format';
import ProductCard from './ProductCard';

function CircleBadge() {
  return (
    <svg className="hero-badge" viewBox="0 0 150 150" aria-hidden="true">
      <defs>
        <path id="hero-circ" d="M75,75 m-52,0 a52,52 0 1,1 104,0 a52,52 0 1,1 -104,0" />
      </defs>
      <text fill="#fff" fontSize="12.5" fontWeight="700" letterSpacing="2.4" fontFamily="Archivo">
        <textPath href="#hero-circ">CUSTOM SIGNAGE • ACRYLIC • LED •</textPath>
      </text>
      <circle cx="75" cy="75" r="8" fill="#D20E12" />
    </svg>
  );
}

function ImgOrBlank({ src, alt, label }) {
  return src ? <img src={src} alt={alt} loading="lazy" decoding="async" /> : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13, textAlign: 'center', padding: 12 }}>{label}</div>;
}

const FEATURES = [
  { icon: PenTool, title: '100% Custom Products', text: 'Every piece is cut and finished to your size, colors and design.' },
  { icon: Layers, title: 'Complete Product Range', text: 'Signage, acrylic, LED, neon, printing and promotional items in one shop.' },
  { icon: ClipboardCheck, title: 'Easy & Practical Process', text: 'Send your idea online, get a quotation, and track it from your account.' },
  { icon: MapPin, title: 'Serving Different Areas', text: 'Based in Agdao, Davao City, with delivery and installation available.' },
];

const STEPS = [
  ['01', 'CONSULTATION', 'Tell us what you need through WhatsApp or our consultation form.'],
  ['02', 'SEND DESIGN', 'Include your design, size, or visual references.'],
  ['03', 'PRODUCTION', 'Our team produces your order according to the agreed specifications.'],
  ['04', 'READY TO USE', 'Your product is finished and ready for delivery or installation.'],
];

export default function Home() {
  const { s } = useSettings();
  const hero = s('hero', {});
  const about = s('about', {});
  const stats = s('stats', {});
  const products = useAsync(() => listProducts({ featured: true }), []);
  const gallery = useAsync(() => listGallery({ limit: 3, featured: true }), []);
  const articles = useAsync(() => listArticles({ limit: 3 }), []);
  const reviews = useAsync(() => listApprovedReviews(3), []);
  const track = useRef(null);
  const scroll = (dir) => track.current?.scrollBy({ left: dir * 310, behavior: 'smooth' });
  const wa = waLink(s('whatsapp'));
  const statItems = [
    [stats.years, 'Years of experience'],
    [stats.projects, 'Completed projects'],
    [stats.clients, 'Satisfied clients'],
  ].filter(([v]) => v !== null && v !== undefined && v !== '');

  return (
    <>
      <Seo />
      <section className="hero">
        <div className="container">
          <Reveal className="hero-media">
            <div className="frame">
              <ImgOrBlank src={hero.image_url} alt="Illuminated signage made by AJZ Signages" label="Hero photo: upload in Admin → Website settings" />
            </div>
            <CircleBadge />
          </Reveal>
          <Reveal className="hero-text" delay={0.1}>
            <div className="label">AJZ Signages Making Services</div>
            <h1>{hero.title || 'Custom signage, fabricated in Davao City.'}</h1>
            <p className="lead">{hero.subtitle || 'Acrylic fabrication, LED and neon signs, 3D lettering and printing for businesses, schools, organizations and events.'}</p>
            <div className="row">
              <Link className="btn" to="/request-quotation">Request a Quotation <ArrowRight size={18} aria-hidden /></Link>
              <Link className="btn btn-ghost" to="/gallery">View Our Projects</Link>
            </div>
            {products.data?.length >= 2 && (
              <div className="hero-mini" aria-hidden="true">
                <div className="m1"><ImgOrBlank src={products.data[0].image_url} alt="" label={products.data[0].name} /></div>
                <div className="m2"><ImgOrBlank src={products.data[1].image_url} alt="" label={products.data[1].name} /></div>
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <section id="about" className="section section-alt">
        <div className="container split" style={{ alignItems: 'center', gap: 64 }}>
          <Reveal className="main-col" style={{ flex: '1 1 440px' }}>
            <div style={{ aspectRatio: '5 / 4', background: 'var(--bg)', border: '1px solid var(--border)', overflow: 'hidden' }}>
              <ImgOrBlank src={about.image_url} alt="AJZ Signages workshop" label="Workshop photo: upload in Admin → Website settings" />
            </div>
          </Reveal>
          <Reveal className="side-col" style={{ flex: '1 1 440px' }}>
            <div className="label">About AJZ</div>
            <h2 className="h2" style={{ marginTop: 0 }}>{about.heading || 'Premium Acrylic & Custom Signage Solutions for Your Business'}</h2>
            <p className="lead">{about.text}</p>
            {statItems.length > 0 && (
              <div className="stats" style={{ gridTemplateColumns: `repeat(${statItems.length}, minmax(0, 1fr))` }}>
                {statItems.map(([v, l]) => (
                  <div key={l}>
                    <div className="num-big">{v}+</div>
                    <div className="muted small">{l}</div>
                  </div>
                ))}
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="label">Why choose AJZ</div>
          <h2 className="h2" style={{ margin: '12px 0 48px', maxWidth: 720 }}>Made to order, from first sketch to installation.</h2>
          <div className="features">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.05}>
                <f.icon size={28} color="var(--red)" strokeWidth={1.75} aria-hidden />
                <h3 style={{ fontSize: 20 }}>{f.title}</h3>
                <p className="muted">{f.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {products.data?.length > 0 && (
        <section className="section section-black">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="label">Featured products</div>
                <h2>What we make</h2>
              </div>
              <div className="row">
                <button className="icon-btn" aria-label="Previous products" onClick={() => scroll(-1)}><ChevronLeft size={20} /></button>
                <button className="icon-btn" style={{ background: 'var(--red)', borderColor: 'var(--red)' }} aria-label="Next products" onClick={() => scroll(1)}><ChevronRight size={20} /></button>
              </div>
            </div>
            <div className="carousel" ref={track}>
              {products.data.map((p) => <ProductCard key={p.id} product={p} compact />)}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="label">How it works</div>
          <h2 className="h2" style={{ margin: '12px 0 48px' }}>Four steps to a finished sign</h2>
          <ol className="steps" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {STEPS.map(([n, t, d]) => (
              <li key={n} className="step">
                <div className="n">{n}</div>
                <h3>{t}</h3>
                <p className="muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {gallery.data?.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="section-head">
              <div>
                <div className="label">Gallery</div>
                <h2>Recent projects</h2>
              </div>
              <Link className="btn btn-ghost" to="/gallery">View All Projects</Link>
            </div>
            <div className="mosaic">
              {gallery.data.map((g, i) => (
                <Link key={g.id} to={`/gallery?project=${g.slug}`} className={`tile ${i === 0 ? 'tall' : ''}`}>
                  {g.cover_image && <img src={g.cover_image} alt={g.title} loading="lazy" />}
                  {g.is_demo && <span className="demo-tag">Demo image</span>}
                  <span className="tile-caption">
                    <span className="label" style={{ display: 'block' }}>{galleryLabel(g.category)}</span>
                    <span style={{ display: 'block', fontSize: i === 0 ? 22 : 18, fontWeight: 700, marginTop: 6 }}>{g.title}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviews.data?.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="label">Reviews</div>
                <h2>From customers with completed orders</h2>
              </div>
            </div>
            <div className="grid-3">
              {reviews.data.map((r) => (
                <figure key={r.id} className="review-card" style={{ margin: 0 }}>
                  <div className="stars" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, i) => <Star key={i} size={18} color="var(--red)" fill={i < r.rating ? 'var(--red)' : 'none'} aria-hidden />)}
                  </div>
                  <blockquote className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.body}</blockquote>
                  <figcaption className="row-between small">
                    <strong>{r.display_name}</strong>
                    <span className="muted">{r.product_name} · Verified order</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {articles.data?.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="label">Articles</div>
                <h2>Latest from the shop</h2>
              </div>
              <Link className="btn btn-ghost" to="/articles">All Articles</Link>
            </div>
            <div className="grid-3">
              {articles.data.map((a) => (
                <Link key={a.id} to={`/articles/${a.slug}`} className="article-card">
                  {a.cover_image ? <img className="cover" src={a.cover_image} alt="" loading="lazy" /> : <div className="cover-empty">AJZ Signages</div>}
                  <span className="muted small">{date(a.published_at)}</span>
                  <h3 style={{ fontSize: 20 }}>{a.title}</h3>
                  <p className="muted">{a.excerpt}</p>
                  <span className="red bold small">Read More</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="cta-band">
        <div className="container">
          <div style={{ maxWidth: 640 }}>
            <h2>Customize Your Idea. Create Something Different.</h2>
            <p style={{ marginTop: 14, fontSize: 17 }}>Send us your design or a rough idea. We will reply with options and a quotation.</p>
          </div>
          <div className="row">
            <Link className="btn btn-black" to="/request-quotation">Request Quotation</Link>
            {wa && (
              <a className="btn btn-white" href={wa} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={18} aria-hidden /> WhatsApp Us
              </a>
            )}
            {s('messenger_url') && (
              <a className="btn btn-ghost" style={{ borderColor: '#fff' }} href={s('messenger_url')} target="_blank" rel="noopener noreferrer">Messenger</a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
