import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X, Mail, Phone, MapPin, MessageCircle, Facebook, Instagram, User } from 'lucide-react';
import Brand from '../common/Brand';
import { useSettings } from '../../contexts/SettingsContext';
import { useAuth } from '../../contexts/AuthContext';
import { orPlaceholder } from '../../lib/format';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About Us' },
  { to: '/products', label: 'Products & Services' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/articles', label: 'Articles' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, isTeam } = useAuth();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="site-header">
      <div className="container">
        <Brand />
        <nav className="main-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="icon-btn hide-mobile" to={user ? (isTeam ? '/admin' : '/account') : '/login'} aria-label={user ? 'My account' : 'Log in'}>
            <User size={18} />
          </Link>
          <Link className="btn hide-mobile" to="/request-quotation">Request a Quotation</Link>
          <button className="icon-btn menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="mobile-nav">
          <nav className="container" aria-label="Mobile">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                {n.label}
              </NavLink>
            ))}
            <NavLink to={user ? (isTeam ? '/admin' : '/account') : '/login'}>{user ? 'My account' : 'Log in'}</NavLink>
            <Link className="btn" style={{ marginTop: 16 }} to="/request-quotation">Request a Quotation</Link>
          </nav>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const { s } = useSettings();
  const fb = s('facebook_url');
  const ig = s('instagram_url');
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="stack">
          <Brand />
          <p className="muted small">{s('tagline', 'Custom Acrylic & Signage Solutions.')}</p>
          <div className="row">
            {fb && <a className="icon-btn" href={fb} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={18} /></a>}
            {ig && <a className="icon-btn" href={ig} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={18} /></a>}
          </div>
        </div>
        <div>
          <h2>Navigation</h2>
          <div className="footer-links">
            {NAV.map((n) => <Link key={n.to} to={n.to}>{n.label}</Link>)}
            <Link to="/privacy">Privacy Policy</Link>
          </div>
        </div>
        <div>
          <h2>Contact</h2>
          <div className="stack-sm small">
            <span className="contact-line"><Mail size={16} aria-hidden />{orPlaceholder(s('email'), 'Email')}</span>
            <span className="contact-line"><Phone size={16} aria-hidden />{orPlaceholder(s('phone'), 'Phone')}</span>
            <span className="contact-line"><MessageCircle size={16} aria-hidden />WhatsApp {orPlaceholder(s('whatsapp'), 'Number')}</span>
          </div>
        </div>
        <div>
          <h2>Address</h2>
          <p className="contact-line small"><MapPin size={16} aria-hidden />{s('address', 'Agdao, Davao City, Davao Region, Philippines')}</p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {s('business_name', 'AJZ Signages Making Services')}. All rights reserved.</span>
        <Link to="/privacy" className="muted">Privacy Policy</Link>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <Link to="/account/messages" className="btn float-msg" aria-label="Message us">
        <MessageCircle size={20} aria-hidden /> <span className="float-text">Message us</span>
      </Link>
    </>
  );
}
