import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AppWindow, BadgeCheck, Building2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Gauge, HardHat, KeyRound, LayoutDashboard, LogOut, Moon, Settings, ShieldCheck, Store, Sun, Truck, Users, Wrench, X } from 'lucide-react';
import Logo from './Logo';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import '../styles/sidebar.css';

interface SidebarProps {
  isMobile: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

const NAV_GROUPS = [
  {
    label: 'Monitoring',
    items: [
      { name: 'Dashboard 360', path: '/dashboard/overview', icon: LayoutDashboard },
      { name: 'Vendor', path: '/dashboard/vendors', icon: Store },
      { name: 'Unit Alat Berat', path: '/dashboard/units', icon: Truck },
    ],
  },
  {
    label: 'Input Data',
    items: [
      { name: 'PA & Fuel Ratio', path: '/dashboard/operation', icon: Gauge },
      { name: 'QHSE Bulanan', path: '/dashboard/qhse', icon: HardHat },
      { name: 'Commissioning', path: '/dashboard/commissioning', icon: BadgeCheck },
      { name: 'SPIP', path: '/dashboard/spip', icon: Wrench },
      { name: 'Evaluasi CSI & CMT', path: '/dashboard/evaluations', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Akun',
    items: [{ name: 'Settings', path: '/dashboard/settings', icon: Settings }],
  },
];

const ADMIN_ITEMS = [
  { name: 'Company', path: '/dashboard/admin/companies', icon: Building2 },
  { name: 'Applications', path: '/dashboard/admin/applications', icon: AppWindow },
  { name: 'Privileges', path: '/dashboard/admin/privileges', icon: KeyRound },
  { name: 'Users', path: '/dashboard/admin/users', icon: Users },
];

const initials = (name: string) =>
  name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

// Geometric ornament for the lower part of the sidebar
const Shapes: React.FC = () => (
  <svg className="sb-shapes" viewBox="0 0 240 240" fill="none" aria-hidden="true">
    <rect x="70" y="40" width="120" height="120" rx="22" transform="rotate(24 130 100)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
    <rect x="98" y="68" width="64" height="64" rx="14" transform="rotate(24 130 100)" fill="rgba(249, 168, 212,0.10)" stroke="rgba(249, 168, 212,0.35)" strokeWidth="1.5" />
    <circle cx="70" cy="170" r="46" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" strokeDasharray="4 7" />
    <circle cx="70" cy="170" r="6" fill="rgba(249, 168, 212,0.45)" />
    <circle cx="186" cy="196" r="3" fill="rgba(255,255,255,0.35)" />
    <circle cx="40" cy="96" r="2.5" fill="rgba(255,255,255,0.3)" />
  </svg>
);

const Sidebar: React.FC<SidebarProps> = ({ isMobile, mobileMenuOpen, setMobileMenuOpen }) => {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { signOut, isSuperUser, profile, user } = useAuth();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const inAdmin = location.pathname.startsWith('/dashboard/admin');
  // Open by default while on an admin page
  const [adminOpen, setAdminOpen] = useState(inAdmin);

  // The mobile drawer always shows labels
  const collapsed = isMobile ? false : isCollapsed;
  const closeOnMobile = () => isMobile && setMobileMenuOpen(false);

  const toggleAdmin = () => {
    // Collapsed rail has no room for sub-items, so expand it first
    if (collapsed) {
      setIsCollapsed(false);
      setAdminOpen(true);
      return;
    }
    setAdminOpen((open) => !open);
  };

  const displayName = profile?.fullName || user?.email || 'User';
  const meta = isSuperUser ? 'SUPER USER' : profile?.company?.name ?? user?.email ?? '';

  const className = ['sb', collapsed && 'is-collapsed', isMobile && 'is-mobile', isMobile && mobileMenuOpen && 'is-open'].filter(Boolean).join(' ');

  return (
    <aside className={className} aria-label="Main navigation">
      <div className="sb-deco">
        <div className="sb-grid" />
        <Shapes />
      </div>

      <div className="sb-head">
        <div className="sb-brand">
          <Logo className="sb-brand-mark" />
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <div className="sb-brand-name">CMT 360</div>
              <div className="sb-brand-sub">Contractor management</div>
            </div>
          )}
        </div>
        {isMobile ? (
          <button className="sb-icon-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        ) : (
          <button
            className="sb-icon-btn"
            onClick={() => setIsCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        )}
      </div>

      <nav className="sb-nav">
        {NAV_GROUPS.map((group) => (
          <React.Fragment key={group.label}>
            <div className="sb-label">{group.label}</div>
            {group.items.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={closeOnMobile}
                className={({ isActive }) => `sb-link${isActive ? ' active' : ''}`}
                title={collapsed ? name : undefined}
              >
                <span className="sb-link-icon"><Icon size={19} /></span>
                <span className="sb-link-text">{name}</span>
              </NavLink>
            ))}
          </React.Fragment>
        ))}

        {isSuperUser && (
          <>
            <div className="sb-label">Administration</div>
            <button
              className={`sb-link${inAdmin ? ' is-current' : ''}`}
              onClick={toggleAdmin}
              aria-expanded={adminOpen && !collapsed}
              title={collapsed ? 'Admin Management' : undefined}
            >
              <span className="sb-link-icon"><ShieldCheck size={19} /></span>
              <span className="sb-link-text">Admin Management</span>
              <span className={`sb-chevron${adminOpen ? ' is-open' : ''}`}><ChevronDown size={16} /></span>
            </button>
            {adminOpen && !collapsed && (
              <div className="sb-sub">
                {ADMIN_ITEMS.map(({ name, path, icon: Icon }) => (
                  <NavLink key={path} to={path} onClick={closeOnMobile} className={({ isActive }) => `sb-link${isActive ? ' active' : ''}`}>
                    <span className="sb-link-icon"><Icon size={17} /></span>
                    <span className="sb-link-text">{name}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </>
        )}
      </nav>

      <div className="sb-foot">
        <div className="sb-user">
          <div className="sb-avatar" title={collapsed ? displayName : undefined}>{initials(displayName)}</div>
          <div className="sb-user-info">
            <div className="sb-user-name">{displayName}</div>
            {meta && <div className={`sb-user-meta${isSuperUser ? ' is-super' : ''}`}>{meta}</div>}
          </div>
          <div className="sb-user-actions">
            <button className="sb-icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button
              className="sb-icon-btn sb-signout"
              onClick={async () => { await signOut(); navigate('/login', { replace: true }); }}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
