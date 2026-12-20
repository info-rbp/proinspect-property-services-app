import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import {
  PRIMARY_NAVIGATION,
  activePrimaryCategory,
} from '../../../../packages/marketing/public-navigation';

export function MarketingHeader(_props: { appOrigin?: string; preview?: boolean } = {}) {
  const location = useLocation();
  const { pathname } = location;
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const header = useRef<HTMLDivElement>(null);

  const active = activePrimaryCategory(pathname);
  const current = (href: string) =>
    (pathname.replace(/\/+$/, '') || '/') === href ? 'page' : active === href ? 'location' : undefined;

  useEffect(() => {
    if (mobileMenu.current) mobileMenu.current.open = false;
  }, [location.key]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node) && mobileMenu.current) {
        mobileMenu.current.open = false;
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (mobileMenu.current?.open) {
        mobileMenu.current.open = false;
        mobileMenu.current.querySelector('summary')?.focus();
      }
    };
    const resize = () => {
      if (mobileMenu.current) mobileMenu.current.open = false;
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const closeMobileMenu = () => {
    if (mobileMenu.current) mobileMenu.current.open = false;
  };

  return (
    <div className="mkt-header-wrap" ref={header}>
      <div className="site-container">
        <header className="site-header mkt-site-header pi-website-header">
          <div className="mkt-header-identity">
            <Link
              className="brand mkt-brand"
              to="/"
              aria-label="ProInspect home"
              aria-current={pathname === '/' ? 'page' : undefined}
            >
              ProInspect<span>PROPERTY SERVICES</span>
            </Link>
            <div className="mkt-header-actions">
              <Link className="pi-header-signin pi-header-secondary" to="/book">
                Book Now
              </Link>
              <Link className="pi-header-signin pi-header-secondary" to="/contact">
                Contact Us
              </Link>
              <Link className="button mkt-header-book pi-website-account" to="/client">
                My ProInspect
              </Link>
              <details className="marketing-menu" ref={mobileMenu}>
                <summary aria-label="Site menu">
                  <span aria-hidden="true">☰</span>
                  <span>Menu</span>
                </summary>
                <nav aria-label="Mobile site navigation">
                  <div className="pi-mobile-quick-actions">
                    <Link to="/book" onClick={closeMobileMenu}>
                      Book Now
                    </Link>
                    <Link to="/contact" onClick={closeMobileMenu}>
                      Contact Us
                    </Link>
                  </div>
                  {PRIMARY_NAVIGATION.map((item) => (
                    <Link
                      key={'mobile-' + item.href}
                      to={item.href}
                      aria-current={current(item.href)}
                      onClick={closeMobileMenu}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </details>
            </div>
          </div>
          <div className="mkt-header-navigation">
            <nav className="site-links mkt-site-links" aria-label="Primary navigation">
              {PRIMARY_NAVIGATION.map((item) => (
                <Link
                  key={'desktop-' + item.href}
                  to={item.href}
                  aria-current={current(item.href)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
      </div>
    </div>
  );
}

export function MarketingFooter(_props: { appOrigin?: string } = {}) {
  return (
    <footer className="site-footer mkt-site-footer">
      <div className="site-container">
        <div className="mkt-footer-top pi-footer-compact">
          <div className="mkt-footer-intro">
            <Link className="brand inverse" to="/">
              ProInspect<span>PROPERTY SERVICES</span>
            </Link>
            <p>
              Providing residential and commercial property services, Co-Spaces, maintenance, construction support, leasing and managed solutions in Western Australia.
            </p>
          </div>
          <nav className="pi-footer-actions" aria-label="Footer navigation">
            <Link to="/residential">Residential</Link>
            <Link to="/commercial">Commercial</Link>
            <Link to="/co-spaces">Co-Spaces</Link>
            <Link to="/co-living">Co-Living</Link>
            <Link to="/roomshare">RoomShare</Link>
            <Link to="/maintenance">Maintenance</Link>
            <Link to="/construction">Construction</Link>
            <Link to="/leasing">Leasing</Link>
            <Link to="/subscriptions">Managed Solutions</Link>
            <Link to="/tenants">Tenants</Link>
            <Link to="/resources">Resources</Link>
            <Link to="/example-reports">Example Reports</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/subscription-terms">Subscription terms</Link>
            <Link to="/help-centre">Help Centre</Link>
            <Link to="/about">About Us</Link>
            <Link to="/contact">Contact Us</Link>
          </nav>
        </div>
        <div className="mkt-footer-bottom pi-footer-legal">
          <span>
            © 2026 ProInspect Property Services Pty Ltd · ABN 52 703 550 609 · ACN 703 550 609
          </span>
        </div>
      </div>
    </footer>
  );
}
