import { Suspense, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { paths } from '../app/paths';
import { useTheme } from '../app/useTheme';
import { Brand } from '../components/Brand';
import { PageLoading } from '../components/LoadingState';
import { ThemeToggle } from '../components/ThemeToggle';
import { Button, Container } from '../components/ui';

const primaryLinks = [
  { to: paths.home, text: 'Home', end: true },
  { to: paths.workspace, text: 'Workspace', end: false },
  { to: paths.signIn, text: 'Sign in', end: true },
];

function PrimaryNavigation({
  className,
  onSelect,
}: {
  className: string;
  onSelect?: () => void;
}) {
  return (
    <nav aria-label="Primary" className={className}>
      {primaryLinks.map(({ to, text, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={
            to === paths.signIn
              ? 'button button-primary portal-link'
              : 'nav-link'
          }
          onClick={onSelect}
        >
          {text}{' '}
          {to === paths.signIn && <ArrowUpRight size={16} aria-hidden="true" />}
        </NavLink>
      ))}
    </nav>
  );
}

function Header({ theme, toggleTheme }: ReturnType<typeof useTheme>) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) dialog.current?.close();
    }
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function showMenu() {
    dialog.current?.showModal();
    setOpen(true);
  }

  function closeMenu() {
    dialog.current?.close();
    setOpen(false);
  }

  return (
    <header className="site-header">
      <Container className="header-inner">
        <Brand />
        <PrimaryNavigation className="desktop-nav" />
        <div className="header-controls">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <Button
            variant="quiet"
            className="menu-toggle icon-button"
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-controls="mobile-navigation"
            aria-label="Open navigation menu"
            onClick={showMenu}
          >
            <Menu size={21} aria-hidden="true" />
          </Button>
        </div>
      </Container>
      <dialog
        id="mobile-navigation"
        ref={dialog}
        className="mobile-drawer"
        aria-labelledby="mobile-navigation-title"
        onClose={() => setOpen(false)}
      >
        <div className="drawer-inner">
          <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
            <h2
              id="mobile-navigation-title"
              className="font-display text-lg font-bold"
            >
              Navigation
            </h2>
            <Button
              variant="quiet"
              className="icon-button"
              aria-label="Close navigation menu"
              onClick={closeMenu}
            >
              <X size={21} aria-hidden="true" />
            </Button>
          </div>
          <PrimaryNavigation className="drawer-nav" onSelect={closeMenu} />
          <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
            <span className="text-sm font-medium">Appearance</span>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
      </dialog>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <Container className="footer-inner">
        <div className="grid max-w-md gap-4">
          <Brand />
          <p className="text-sm leading-relaxed text-muted">
            Qaryati is an educational sandbox for student research and
            Palestinian village heritage documentation.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6" aria-label="Footer">
          {primaryLinks.map(({ to, text, end }) => (
            <NavLink key={to} to={to} end={end} className="footer-link">
              {text}
            </NavLink>
          ))}
        </nav>
      </Container>
    </footer>
  );
}

export function AppShell() {
  const { pathname, hash } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const theme = useTheme();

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
      <Header key={pathname} {...theme} />
      <main id="main-content" ref={main} tabIndex={-1}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
