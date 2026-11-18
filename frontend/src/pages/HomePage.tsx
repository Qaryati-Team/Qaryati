import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { paths } from '../app/paths';
import { HeritageImage } from '../components/HeritageImage';
import {
  ButtonLink,
  Container,
  Eyebrow,
  PageTitle,
  SandboxBanner,
} from '../components/ui';

export function HomePage() {
  return (
    <Container className="page-space grid gap-6 sm:gap-8">
      <PageTitle>Palestinian Heritage Archive</PageTitle>
      <SandboxBanner />
      <section className="home-hero">
        <div className="home-intro">
          <Eyebrow>Living Heritage Documentation</Eyebrow>
          <h1 className="display-title">Every Village Has a Story.</h1>
          <p className="intro-copy">
            Preserving the collective memory, oral heritage, and historical
            geography of Palestinian villages through student-led academic
            documentation.
          </p>
          <div className="home-actions">
            <ButtonLink to={paths.workspace}>
              Contributor workspace <ArrowRight size={18} aria-hidden="true" />
            </ButtonLink>
            <ButtonLink to={paths.signIn} variant="secondary">
              Sign in <ArrowUpRight size={16} aria-hidden="true" />
            </ButtonLink>
          </div>
        </div>
        <HeritageImage className="home-image" />
      </section>
    </Container>
  );
}
