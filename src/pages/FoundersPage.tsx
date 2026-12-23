import { FOUNDERS } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { FounderCard } from '../components/FounderCard';
import { NextLink } from '../components/NextLink';

export function FoundersPage() {
  return (
    <Page className="founders-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Founders who changed history</p>
          <AnimatedHeading as="h1" text="The people behind the names" className="page-hero__title" />
          <p className="page-hero__lede">
            Thirteen founders, inventors and builders. Some were engineers, some were salesmen, one was a pharmacist and one was a
            bank clerk. Read their profiles to see how they turned ideas into institutions — and what they learned along the way.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="All founders">
        <div className="container">
          <div className="founder-grid founder-grid--page">
            {FOUNDERS.map((founder, index) => (
              <Reveal key={founder.slug} delay={(index % 4) * 0.05}>
                <FounderCard founder={founder} tone="light" />
              </Reveal>
            ))}
          </div>
          <p className="credit-note">
            Portraits come from Wikimedia Commons. Where no portrait is available, a monogram is shown instead of an invented image.
          </p>
        </div>
      </section>
      <NextLink to="/objects" label="See the objects" />
    </Page>
  );
}
