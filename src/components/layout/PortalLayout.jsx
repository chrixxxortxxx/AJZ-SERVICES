import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FileText, MessageCircle, CreditCard, Plus, User, LogOut, Menu, SquareKanban, CalendarDays,
  ChartColumn, Boxes, Users, Package, Images, Newspaper, Star, Settings, Globe,
} from 'lucide-react';
import Brand from '../common/Brand';
import NotificationBell from './NotificationBell';
import { useAuth } from '../../contexts/AuthContext';

const CUSTOMER_NAV = [
  { to: '/account', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/account/quotations', label: 'My Quotations', icon: FileText },
  { to: '/account/messages', label: 'Messages', icon: MessageCircle },
  { to: '/account/payments', label: 'Payments', icon: CreditCard },
  { to: '/request-quotation', label: 'New Request', icon: Plus },
  { to: '/account/settings', label: 'Account Settings', icon: User },
];

// roles: which team roles see the item
const ADMIN_NAV = [
  { group: 'Orders' },
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, roles: ['admin', 'staff', 'installer'] },
  { to: '/admin/quotations', label: 'Quotations', icon: FileText, roles: ['admin', 'staff'] },
  { to: '/admin/messages', label: 'Messages', icon: MessageCircle, roles: ['admin', 'staff'] },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard, roles: ['admin', 'staff'] },
  { group: 'Workshop' },
  { to: '/admin/production', label: 'Production board', icon: SquareKanban, roles: ['admin', 'staff', 'installer'] },
  { to: '/admin/installations', label: 'Installations', icon: CalendarDays, roles: ['admin', 'staff', 'installer'] },
  { to: '/admin/materials', label: 'Materials stock', icon: Boxes, roles: ['admin', 'staff', 'installer'] },
  { group: 'Website' },
  { to: '/admin/products', label: 'Products', icon: Package, roles: ['admin', 'staff'] },
  { to: '/admin/gallery', label: 'Gallery', icon: Images, roles: ['admin', 'staff'] },
  { to: '/admin/articles', label: 'Articles', icon: Newspaper, roles: ['admin', 'staff'] },
  { to: '/admin/reviews', label: 'Reviews', icon: Star, roles: ['admin', 'staff'] },
  { group: 'Business' },
  { to: '/admin/reports', label: 'Reports', icon: ChartColumn, roles: ['admin'] },
  { to: '/admin/team', label: 'Team & activity', icon: Users, roles: ['admin'] },
  { to: '/admin/settings', label: 'Website settings', icon: Settings, roles: ['admin'] },
];

export default function PortalLayout({ area }) {
  const { profile, role, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [pathname]);

  const items = area === 'admin' ? ADMIN_NAV.filter((n) => n.group || n.roles.includes(role)) : CUSTOMER_NAV;
  const visible = items.filter((n, i) => !n.group || (items[i + 1] && !items[i + 1].group));

  return (
    <div className="portal">
      <a href="#portal-main" className="skip-link">Skip to content</a>
      {open && <div className="side-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Sections">
        <div style={{ padding: '0 8px' }}>
          <Brand to={area === 'admin' ? '/admin' : '/'} word={area === 'admin' ? 'ADMIN' : 'SIGNAGES'} />
        </div>
        <nav className="side-nav">
          {visible.map((n, i) =>
            n.group ? (
              <div key={`g${i}`} className="side-group">{n.group}</div>
            ) : (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <n.icon size={18} aria-hidden /> {n.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="side-nav" style={{ marginTop: 'auto', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <NavLink to="/"><Globe size={18} aria-hidden /> View website</NavLink>
          <button
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
          >
            <LogOut size={18} aria-hidden /> Log out
          </button>
        </div>
      </aside>
      <div className="portal-main">
        <div className="topbar">
          <div className="row">
            <button className="icon-btn side-toggle" aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu size={20} />
            </button>
            <span className="muted small ellipsis">{profile?.full_name || profile?.email}</span>
          </div>
          <NotificationBell />
        </div>
        <main id="portal-main" className="portal-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
