import {
  ArrowLeft,
  CircleAlert,
  Compass,
  LockKeyhole,
  RefreshCw,
  Unplug,
} from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { paths } from '../app/paths';
import {
  Button,
  ButtonLink,
  Card,
  Container,
  IconTile,
  PageTitle,
} from '../components/ui';

const statuses = {
  notFound: {
    icon: Compass,
    title: 'Page not found',
    text: 'This page may have moved, or the address may be incorrect.',
  },
  restricted: {
    icon: LockKeyhole,
    title: 'Access restricted',
    text: 'You need an authorized account with access to this part of Qaryati.',
  },
  unavailable: {
    icon: Unplug,
    title: 'Service unavailable',
    text: 'This service is currently unavailable. You can return home or try again later.',
  },
  error: {
    icon: CircleAlert,
    title: 'Something went wrong',
    text: 'We couldn’t open this page. Reload to try again.',
  },
};

export function StatusPage({ kind }: { kind: keyof typeof statuses }) {
  const { icon: Icon, title, text } = statuses[kind];

  return (
    <Container className="section-space">
      <PageTitle>{title}</PageTitle>
      <Card className="status-card">
        <IconTile>
          <Icon size={24} />
        </IconTile>
        <h1 className="page-title">{title}</h1>
        <p className="intro-copy">{text}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonLink
            to={paths.home}
            variant={kind === 'error' ? 'secondary' : 'primary'}
          >
            <ArrowLeft size={17} aria-hidden="true" /> Back to home
          </ButtonLink>
          {kind === 'error' && (
            <Button onClick={() => window.location.reload()}>
              <RefreshCw size={17} aria-hidden="true" /> Reload page
            </Button>
          )}
        </div>
      </Card>
    </Container>
  );
}

export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error)) {
    switch (error.status) {
      case 401:
      case 403:
        return <StatusPage kind="restricted" />;
      case 404:
        return <StatusPage kind="notFound" />;
      case 503:
        return <StatusPage kind="unavailable" />;
    }
  }
  return <StatusPage kind="error" />;
}
