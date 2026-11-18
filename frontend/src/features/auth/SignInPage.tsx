import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { HeritageImage } from '../../components/HeritageImage';
import {
  Breadcrumbs,
  Container,
  Eyebrow,
  Notice,
  PageTitle,
} from '../../components/ui';
import { authentication } from './authentication';
import { SignInForm } from './SignInForm';

export function SignInPage() {
  return (
    <Container className="page-space grid gap-6">
      <PageTitle>Sign in</PageTitle>
      <Breadcrumbs
        ancestors={[{ label: 'Home', to: paths.home }]}
        current="Sign in"
      />
      <div className="sign-in-layout">
        <HeritageImage className="sign-in-image" />
        <section className="sign-in-panel">
          <div className="mx-auto grid w-full max-w-md grid-cols-1 gap-6">
            <div>
              <Eyebrow>Contributor access</Eyebrow>
              <h1 className="page-title mt-2">Sign in</h1>
              <p className="intro-copy mt-3">
                Access your Qaryati contributor account.
              </p>
            </div>
            {authentication.status === 'unavailable' && (
              <Notice
                id="sign-in-availability"
                tone="restricted"
                title="Sign-in is unavailable"
              >
                <p>
                  Authentication isn’t connected yet. Use sample text to preview
                  the form.
                </p>
              </Notice>
            )}
            <SignInForm authentication={authentication} />
            <div className="border-t border-line pt-3">
              <Link to={paths.workspace} className="text-link">
                Preview the workspace{' '}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </Container>
  );
}
