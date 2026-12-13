import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { Menu } from 'lucide-react';
import Logo from '../components/Logo';

const DashboardLayout: React.FC = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false); // close mobile menu on resize to desktop
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // New page starts at the top, whether the content area (desktop) or the window (mobile) scrolls
  const { pathname } = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--surface-color)' }}>
      <Sidebar isMobile={isMobile} mobileMenuOpen={mobileMenuOpen} setMobileMenuOpen={setMobileMenuOpen} />

      {isMobile && mobileMenuOpen && <div className="dash-overlay" onClick={() => setMobileMenuOpen(false)} />}

      {/* Styles in styles/sidebar.css (.dash-*) */}
      <main className="dash-main">
        <div className="dash-canvas" aria-hidden="true" />

        {isMobile && (
          <div className="dash-mobile-bar">
            <button className="sb-icon-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
              <Menu size={22} />
            </button>
            <span className="sb-brand">
              <Logo className="sb-brand-mark" size={16} style={{ width: '2rem', height: '2rem', borderRadius: '0.65rem' }} />
              <span className="sb-brand-name" style={{ fontSize: '1.15rem' }}>CMT 360</span>
            </span>
          </div>
        )}
        {/* Scrolls here so pages can opt into filling the viewport (flex: 1 + minHeight: 0) */}
        <div className="dash-content" ref={contentRef}>
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
