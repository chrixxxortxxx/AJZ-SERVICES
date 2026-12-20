import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { useSettings } from '../../contexts/SettingsContext';
import { paragraphs } from '../../lib/format';

export default function About() {
  const { s } = useSettings();
  const about = s('about', {});
  const stats = s('stats', {});
  const statItems = [
    [stats.years, 'Years of experience'],
    [stats.projects, 'Completed projects'],
    [stats.clients, 'Satisfied clients'],
  ].filter(([v]) => v !== null && v !== undefined && v !== '');

  return (
    <>
      <Seo title="About Us" description="AJZ Signages Making Services: custom acrylic, LED, neon, 3D lettering and printing in Agdao, Davao City." />
      <section className="page-hero">
        <div className="container">
          <div className="label">About us</div>
          <h1>{about.heading || 'Premium Acrylic & Custom Signage Solutions for Your Business'}</h1>
        </div>
      </section>
      <section className="section">
        <div className="container split" style={{ gap: 64 }}>
          <div className="main-col" style={{ flex: '1 1 460px' }}>
            {paragraphs(about.text).map((p, i) => <p key={i} className="lead" style={{ maxWidth: 'none' }}>{p}</p>)}
            {statItems.length > 0 && (
              <div className="stats" style={{ gridTemplateColumns: `repeat(${statItems.length}, minmax(0, 1fr))` }}>
                {statItems.map(([v, l]) => (
                  <div key={l}><div className="num-big">{v}+</div><div className="muted small">{l}</div></div>
                ))}
              </div>
            )}
            <div className="row">
              <Link className="btn" to="/request-quotation">Request a Quotation</Link>
              <Link className="btn btn-ghost" to="/gallery">See our work</Link>
            </div>
          </div>
          <div className="side-col" style={{ flex: '1 1 420px' }}>
            <div style={{ aspectRatio: '4 / 5', background: 'var(--surface)', border: '1px solid var(--border)', overflow: 'hidden' }}>
              {about.image_url ? <img src={about.image_url} alt="AJZ Signages workshop" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
            </div>
            <p className="muted small">{s('address', 'Agdao, Davao City, Davao Region, Philippines')}</p>
          </div>
        </div>
      </section>
    </>
  );
}
