import { brandBySlug, storyBySlug } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { HeroSearch } from '../components/SearchBox';
import { SectionHeading } from '../components/SectionHeading';
import { BrandCard } from '../components/BrandCard';
import { StoryCard } from '../components/StoryCard';
import { NextLink } from '../components/NextLink';

const START_BRANDS = ['apple', 'kodak', 'toyota'];
const STORIES = ['kodak-invented-the-future', 'blockbuster-said-no-to-netflix', 'walkman-new-habit']
  .map((slug) => storyBySlug(slug))
  .filter((s): s is NonNullable<typeof s> => Boolean(s));

export function HomePage() {
  return (
    <Page className="home home-simple">
      <section className="simple-hero" aria-label="Welcome to Brandora">
        <div className="container simple-hero__inner">
          <p className="eyebrow simple-hero__kicker">A living museum of business history</p>
          <AnimatedHeading as="h1" text="Brandora." className="simple-hero__title" />
          <p className="simple-hero__motto">Every brand has a story. Find yours.</p>
          <HeroSearch />
        </div>
      </section>

      <section className="section section--paper" aria-label="Start with a brand">
        <div className="container">
          <SectionHeading
            eyebrow="Start here"
            title="Three brands to begin with"
            action={{ label: 'All brands', to: '/explore' }}
          />
          <div className="brand-grid brand-grid--three">
            {START_BRANDS.map((slug, index) => {
              const brand = brandBySlug(slug);
              if (!brand) return null;
              return (
                <Reveal key={slug} delay={index * 0.06} className="brand-grid__cell">
                  <BrandCard brand={brand} />
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section--sand" aria-label="Stories">
        <div className="container">
          <SectionHeading
            eyebrow="Stories"
            title="Stories worth reading"
            action={{ label: 'All stories', to: '/stories' }}
          />
          <div className="home-stories">
            {STORIES.map((story, index) => (
              <Reveal key={story.slug} delay={index * 0.06}>
                <StoryCard story={story} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <NextLink to="/explore" label="Explore all nine brands" />
    </Page>
  );
}
