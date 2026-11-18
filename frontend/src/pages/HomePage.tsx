import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { paths } from '../app/paths';
import { HeritageImage } from '../components/HeritageImage';
import { ButtonLink, Container, Eyebrow, PageTitle } from '../components/ui';

export function HomePage() {
  return (
    <Container className="section-space">
      <PageTitle>Palestinian Heritage Archive</PageTitle>
      <section className="home-hero">
        <div className="home-intro">
          <Eyebrow>Palestinian Heritage Archive</Eyebrow>
          <h1 className="display-title">
            The villages
            <br className="hidden sm:block" /> we remember.
          </h1>
          <p className="intro-copy">
            Qaryati is a digital archive for the villages of Palestine, their
            histories, and the sources that help us understand them.
          </p>
          <div className="flex flex-wrap gap-3">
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
