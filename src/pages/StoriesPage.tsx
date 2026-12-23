import { STORIES, brandBySlug } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { StoryCard } from '../components/StoryCard';
import { NextLink } from '../components/NextLink';

export function StoriesPage() {
  const [lead, ...rest] = STORIES;

  return (
    <Page className="stories-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Case studies</p>
          <AnimatedHeading as="h1" text="Turning points, examined closely" className="page-hero__title" />
          <p className="page-hero__lede">
            Some moments decide what happens next. Here we slow down and look at {STORIES.length} of them: a wage that changed
            industry, a camera that was ignored, a $50 million offer that was refused, and a market that was created from nothing.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="All case studies">
        <div className="container">
          <Reveal className="stories-lead">
            <StoryCard story={lead} variant="feature" />
          </Reveal>
          <div className="stories-index">
            {rest.map((story, index) => {
              const brand = brandBySlug(story.brandSlug);
              return (
                <Reveal key={story.slug} delay={(index % 2) * 0.07}>
                  <StoryCard story={story} variant="feature" />
                  {brand && (
                    <p className="stories-index__brand">
                      Companion to the <a href={`/brand/${brand.slug}`}>{brand.name}</a> journey
                    </p>
                  )}
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      <NextLink to="/researcher" label="Ask a question" />
    </Page>
  );
}
