import { Link } from 'react-router-dom';
import Brand from '../../components/common/Brand';
import Seo from '../../components/common/Seo';
import { useSettings } from '../../contexts/SettingsContext';

export default function AuthShell({ title, children }) {
  const { s } = useSettings();
  const hero = s('hero', {});
  return (
    <div className="auth">
      <Seo title={title} noindex />
      <div className="auth-art" aria-hidden="true">
        {hero.image_url && <img src={hero.image_url} alt="" />}
        <div className="auth-caption">
          <Brand />
          <p style={{ marginTop: 20, fontSize: 28, fontWeight: 700, lineHeight: 1.25, maxWidth: 440 }}>Track every quotation, from request to installation.</p>
        </div>
      </div>
      <main className="auth-form">
        <div>
          <Link to="/" className="muted small" style={{ textDecoration: 'none' }}>← Back to website</Link>
          {children}
        </div>
      </main>
    </div>
  );
}
