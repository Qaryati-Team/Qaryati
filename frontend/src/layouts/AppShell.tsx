import { Suspense, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { paths } from '../app/paths';
import { Brand } from '../components/Brand';
import { PageLoading } from '../components/LoadingState';
import { Button, Container } from '../components/ui';

const primaryLinks = [
  { to: paths.home, text: 'Home', end: true },
  { to: paths.workspace, text: 'Workspace', end: false },
];

function Header() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  function followLink(event: MouseEvent<HTMLAnchorElement>) {
    if (!open) return;
    setOpen(false);
    if (event.currentTarget.pathname === pathname) toggle.current?.focus();
  }

  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <Container className="header-inner">
        <Brand />
        <Button
          ref={toggle}
          variant="secondary"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="primary-navigation"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <X size={21} aria-hidden="true" />
          ) : (
            <Menu size={21} aria-hidden="true" />
          )}
        </Button>
        <nav
          id="primary-navigation"
          aria-label="Primary"
          className="primary-nav"
          data-open={open}
        >
          {primaryLinks.map(({ to, text, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className="nav-link"
              onClick={followLink}
            >
              {text}
            </NavLink>
          ))}
          <NavLink
            to={paths.signIn}
            className="button button-secondary sign-in-link"
            onClick={followLink}
          >
            Sign in <ArrowUpRight size={16} aria-hidden="true" />
          </NavLink>
        </nav>
      </Container>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <Container className="footer-inner">
        <div className="grid justify-items-start gap-2">
          <Brand />
          <p className="text-sm text-muted">Palestinian Heritage Archive</p>
        </div>
        <nav className="flex flex-wrap gap-x-6" aria-label="Footer">
          {primaryLinks.map(({ to, text, end }) => (
            <NavLink key={to} to={to} end={end} className="footer-link">
              {text}
            </NavLink>
          ))}
          <NavLink to={paths.signIn} className="footer-link">
            Sign in
          </NavLink>
        </nav>
      </Container>
    </footer>
  );
}

export function AppShell() {
  const { pathname, hash } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (pathname === previousPath.current) return;
    previousPath.current = pathname;
    if (!hash) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return (
    <div className="site-layout">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Header key={pathname} />
      <main id="main-content" ref={main} tabIndex={-1}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
