import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Clock3, Grid2X2, LayoutDashboard, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { paths } from '../app/paths';
import { Breadcrumbs, Container, IconTile } from '../components/ui';
import type { Crumb } from '../components/ui';

const sections = [
  { hash: '', label: 'Overview', icon: LayoutDashboard },
  { hash: '#workspace-tools', label: 'Workspace tools', icon: Grid2X2 },
  { hash: '#recent-activity', label: 'Recent activity', icon: Clock3 },
];

export function WorkspaceLayout({
  accountLabel,
  current = 'Workspace',
  showOverviewSections = true,
  children,
}: {
  accountLabel?: string;
  current?: string;
  showOverviewSections?: boolean;
  children: ReactNode;
}) {
  const { pathname, hash } = useLocation();
  const onOverview = pathname.replace(/\/$/, '') === paths.workspace;

  const previousHash = useRef('');
  const links = showOverviewSections ? sections : sections.slice(0, 1);

  useEffect(() => {
    const lastHash = previousHash.current;
    previousHash.current = hash;
    if (!onOverview || !showOverviewSections || (!hash && !lastHash)) return;
    if (!sections.some((section) => section.hash === hash)) return;

    const target = document.getElementById(
      hash ? hash.slice(1) : 'workspace-overview',
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView();
  }, [hash, onOverview, showOverviewSections]);

  const ancestors: Crumb[] = [{ label: 'Home', to: paths.home }];
  if (!onOverview) ancestors.push({ label: 'Workspace', to: paths.workspace });

  return (
    <Container className="page-space grid gap-6">
      <Breadcrumbs ancestors={ancestors} current={current} />
      <div className="workspace-layout">
        <aside className="workspace-sidebar">
          <nav aria-label="Workspace sections">
            <p className="sidebar-label">Workspace</p>
            <ul className="workspace-nav">
              {links.map(({ hash: sectionHash, label, icon: Icon }) => (
                <li key={label}>
                  <Link
                    to={paths.workspace + sectionHash}
                    aria-current={
                      onOverview && hash === sectionHash
                        ? hash
                          ? 'location'
                          : 'page'
                        : undefined
                    }
                    className="sidebar-link"
                  >
                    <Icon size={17} aria-hidden="true" /> {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="account-summary">
            <IconTile>
              <UserRound size={18} />
            </IconTile>
            <div className="min-w-0">
              <p className="wrap-anywhere text-sm font-semibold">
                {accountLabel ?? 'Account unavailable'}
              </p>
              <p className="text-meta text-muted">Contributor account</p>
            </div>
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </Container>
  );
}
