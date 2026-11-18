import { ArrowUpRight, BookOpen, GraduationCap } from 'lucide-react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { Breadcrumbs, Container, Notice, PageTitle } from '../../components/ui';
import { authentication } from './authentication';
import { SignInForm } from './SignInForm';

export function SignInPage() {
  return (
    <Container className="page-space">
      <PageTitle>Sign in</PageTitle>
      <div className="sign-in-wrap">
        <Breadcrumbs
          ancestors={[{ label: 'Home', to: paths.home }]}
          current="Sign in"
        />
        <div className="sign-in-layout">
          <aside
            className="sign-in-heritage"
            aria-label="About the Qaryati archive"
          >
            <div>
              <p className="heritage-label">
                <GraduationCap size={16} aria-hidden="true" /> Academic Student
                Project
              </p>
              <p className="heritage-heading">
                Preserving memory, documenting history.
              </p>
              <p className="heritage-copy">
                Qaryati is an educational archive for studying Palestinian
                villages, archival photography, oral histories, and historical
                geography.
              </p>
            </div>
            <div className="heritage-context">
              <p className="flex items-center gap-2 font-semibold">
                <BookOpen size={18} aria-hidden="true" /> Oral History Archive
              </p>
              <p className="heritage-copy">
                Student research brings together local memories and the records
                that give them context.
              </p>
            </div>
          </aside>
          <section className="sign-in-panel" aria-labelledby="sign-in-heading">
            <div className="mx-auto grid w-full max-w-md grid-cols-1 gap-6">
              <div>
                <p className="preview-label">Academic Sandbox</p>
                <h1 id="sign-in-heading" className="page-title mt-3">
                  Sign In to Contributor Portal
                </h1>
                <p className="intro-copy mt-2">
                  Contributor access is intended for student research and
                  village documentation.
                </p>
              </div>
              {authentication.status === 'unavailable' && (
                <Notice
                  id="sign-in-availability"
                  tone="info"
                  title="Sign-in is unavailable"
                >
                  <p>
                    Authentication isn’t connected yet. Use sample text to
                    preview the form.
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
      </div>
    </Container>
  );
}
