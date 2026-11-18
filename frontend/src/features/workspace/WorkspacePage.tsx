import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock3,
  LockKeyhole,
  MapPin,
} from 'lucide-react';
import { LoadingState } from '../../components/LoadingState';
import {
  ButtonLink,
  Card,
  IconTile,
  Notice,
  PageTitle,
} from '../../components/ui';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout';
import { exampleActivity, workspaceAccess } from './workspace-access';
import type { WorkspaceAccess } from './workspace-access';

const tools = [
  {
    key: 'villages',
    title: 'Village records',
    text: 'Work with village profiles and their documented context.',
    icon: MapPin,
  },
  {
    key: 'knowledge',
    title: 'History and sources',
    text: 'Record historical information and link supporting sources.',
    icon: BookOpen,
  },
  {
    key: 'verification',
    title: 'Verification',
    text: 'Assess specific records and their supporting evidence.',
    icon: ClipboardCheck,
  },
] as const;

function WorkspaceOverview({ access }: { access: WorkspaceAccess }) {
  if (access.status === 'loading')
    return <LoadingState label="Checking workspace access" />;
  if (access.status === 'error') {
    return (
      <Notice tone="error" title="Workspace access could not be checked">
        <p>Reload the page to try again.</p>
      </Notice>
    );
  }

  const authorized = access.status === 'authorized';
  const activity = authorized ? access.activity : exampleActivity;

  return (
    <>
      <section aria-labelledby="workspace-tools">
        <h2 id="workspace-tools" tabIndex={-1} className="section-title mb-4">
          Workspace tools
        </h2>
        <ul className="tools-grid">
          {tools.map(({ key, title, text, icon: Icon }) => {
            const destination = authorized
              ? access.destinations[key]
              : undefined;
            return (
              <li key={key}>
                <Card className="tool-card">
                  <div className="flex items-start justify-between gap-2">
                    <IconTile>
                      <Icon size={20} />
                    </IconTile>
                    {!destination && (
                      <LockKeyhole
                        size={16}
                        className="text-muted"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="grid gap-2">
                    <h3 className="text-lg leading-tight font-semibold">
                      {title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted">{text}</p>
                  </div>
                  {destination ? (
                    <div className="mt-auto grid gap-2">
                      <p className="text-meta text-muted">
                        {destination.scopeLabel}
                      </p>
                      <ButtonLink
                        to={destination.path}
                        variant="secondary"
                        aria-label={`Open ${title.toLowerCase()}`}
                      >
                        Open <ArrowRight size={16} aria-hidden="true" />
                      </ButtonLink>
                    </div>
                  ) : (
                    <p className="tool-status">
                      <span aria-hidden="true" /> Access required
                    </p>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="recent-activity">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="recent-activity" tabIndex={-1} className="section-title">
            Recent activity
          </h2>
          {!authorized && (
            <span className="preview-label">Synthetic preview</span>
          )}
        </div>
        <Card className="activity-card">
          {activity.length === 0 ? (
            <p className="p-5 text-sm text-muted">
              No activity is available for your current scope.
            </p>
          ) : (
            <>
              {!authorized && (
                <p className="activity-note">
                  Sample entries show how contributor activity will appear.
                </p>
              )}
              <ul className="divide-y divide-line">
                {activity.map(({ id, title, context }) => (
                  <li key={id} className="activity-row">
                    <IconTile>
                      <Clock3 size={17} />
                    </IconTile>
                    <div className="min-w-0">
                      <p className="wrap-anywhere text-sm font-semibold">
                        {title}
                      </p>
                      <p className="wrap-anywhere text-meta text-muted">
                        {context}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>
    </>
  );
}

export default function WorkspacePage() {
  return (
    <WorkspaceLayout
      showOverviewSections={
        workspaceAccess.status !== 'loading' &&
        workspaceAccess.status !== 'error'
      }
      accountLabel={
        workspaceAccess.status === 'authorized'
          ? workspaceAccess.accountLabel
          : undefined
      }
    >
      <PageTitle>Contributor workspace</PageTitle>
      <div className="workspace-content">
        <header className="workspace-heading">
          <h1 id="workspace-overview" tabIndex={-1} className="page-title">
            Contributor workspace
          </h1>
          <p className="intro-copy mt-2">
            Document village records, historical sources, and their evidence.
          </p>
          {(workspaceAccess.status === 'unavailable' ||
            workspaceAccess.status === 'restricted') && (
            <Notice tone="restricted" title="Access restricted">
              <p>
                {workspaceAccess.status === 'unavailable'
                  ? 'You’re viewing a preview. Contributor tools require an authorized session and access to the relevant records.'
                  : 'Your account lacks access to the contributor workspace.'}
              </p>
            </Notice>
          )}
        </header>
        <WorkspaceOverview access={workspaceAccess} />
      </div>
    </WorkspaceLayout>
  );
}
