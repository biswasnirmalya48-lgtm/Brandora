import { Link } from 'react-router-dom';
import {
  BRANDS,
  OBJECTS,
  LESSONS,
  INDUSTRIES,
  COUNTRIES,
  KEY_EVENTS,
  ALL_EVENTS,
  ARCHIVE_STATS,
  brandBySlug,
  founderBySlug,
  storyBySlug,
  getImage,
  imgSrc,
} from '../data';
import type { IconName } from '../components/Icon';
import { Page } from '../components/Page';
import { Reveal, AnimatedHeading } from '../components/Reveal';
import { HeroSearch } from '../components/SearchBox';
import { SectionHeading } from '../components/SectionHeading';
import { BrandCard } from '../components/BrandCard';
import { StoryCard } from '../components/StoryCard';
import { FounderCard } from '../components/FounderCard';
import { ObjectCard } from '../components/ObjectCard';
import { Icon } from '../components/Icon';
import { Roundel } from '../components/Ornament';

const FEATURED_STORIES = ['kodak-invented-the-future', 'blockbuster-said-no-to-netflix', 'walkman-new-habit']
  .map((slug) => storyBySlug(slug))
  .filter((s): s is NonNullable<typeof s> => Boolean(s));

const FEATURED_FOUNDERS = ['steve-jobs', 'henry-ford', 'george-eastman', 'kiichiro-toyoda', 'akio-morita', 'howard-schultz']
  .map((slug) => founderBySlug(slug))
  .filter((f): f is NonNullable<typeof f> => Boolean(f));

const ERA_IDS = [
  'coke-1886-invention',
  'ford-1908-model-t',
  'ford-1913-assembly-line',
  'kodak-1935-kodachrome',
  'toyota-1966-corolla',
  'kodak-1975-digital-camera',
  'sony-1979-walkman',
  'sony-1994-playstation',
  'toyota-1997-prius',
  'apple-2001-ipod',
  'apple-2007-iphone',
];
const ERA_EVENTS = ALL_EVENTS.filter((event) => ERA_IDS.includes(event.id));
const ERA_ORDERED = ERA_IDS.map((id) => ERA_EVENTS.find((e) => e.id === id)).filter((e): e is NonNullable<typeof e> => Boolean(e));

const FEATURED_OBJECT_IDS = [
  'obj-model-t',
  'obj-brownie',
  'obj-contour-bottle',
  'obj-apple-ii',
  'obj-walkman',
  'obj-corolla',
  'obj-nokia-3310',
  'obj-iphone',
];
const FEATURED_OBJECTS = FEATURED_OBJECT_IDS.map((id) => OBJECTS.find((o) => o.id === id)).filter((o): o is NonNullable<typeof o> => Boolean(o));

// Deterministic daily pick based on the calendar date.
const TODAY = new Date();
const DAY_OF_YEAR = Math.floor((TODAY.getTime() - new Date(TODAY.getFullYear(), 0, 0).getTime()) / 86_400_000);
const DAILY_POOL = KEY_EVENTS.filter((event) => Boolean(event.image));
const DAILY_EVENT = DAILY_POOL[DAY_OF_YEAR % DAILY_POOL.length];
const DAILY_BRAND = DAILY_EVENT.brandSlug ? brandBySlug(DAILY_EVENT.brandSlug) : undefined;
const TODAY_LABEL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(TODAY);

export function HomePage() {
  return (
    <Page className="home">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="hero" aria-label="Welcome to Brandora">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="hero__kicker">
              <span className="hero__kicker-line" aria-hidden="true" />
              A living museum of global business history
            </p>
            <AnimatedHeading as="h1" text="Brandora." className="hero__title" />
            <p className="hero__motto">Every brand has a story. Every story has a lesson.</p>
            <p className="hero__sub">
              Explore the history of the companies, products, inventions and ideas that shaped our world.
            </p>

            <HeroSearch />

            <div className="hero__quick" aria-label="Popular searches">
              <span className="hero__quick-label">Try</span>
              <Link to="/brand/kodak">Kodak</Link>
              <Link to="/brand/apple">Apple</Link>
              <Link to="/brand/coca-cola">Coca-Cola</Link>
              <Link to="/brand/nokia">Nokia</Link>
              <Link to="/explore?q=1979">1979</Link>
            </div>

            <dl className="hero__stats">
              <div>
                <dt>Brand journeys</dt>
                <dd>{ARCHIVE_STATS.brands}</dd>
              </div>
              <div>
                <dt>Timeline moments</dt>
                <dd>{ARCHIVE_STATS.events}</dd>
              </div>
              <div>
                <dt>Archive images</dt>
                <dd>{ARCHIVE_STATS.images}</dd>
              </div>
              <div>
                <dt>Founders</dt>
                <dd>{ARCHIVE_STATS.founders}</dd>
              </div>
            </dl>
          </div>

          <div className="hero__visual">
            <figure className="hero-plate hero-plate--tall">
              <img src={imgSrc('reading-room')} alt="The domed Main Reading Room of the Library of Congress, with tiers of books." fetchPriority="high" />
              <figcaption>
                <span>Library of Congress</span>
                <span>The Main Reading Room</span>
              </figcaption>
            </figure>
            <figure className="hero-plate hero-plate--main">
              <img src={imgSrc('ford-assembly-1913')} alt="Workers along Ford's moving assembly line in 1913." fetchPriority="high" />
              <figcaption>
                <span>Highland Park, 1913</span>
                <span>Ford’s moving assembly line</span>
              </figcaption>
            </figure>
            <figure className="hero-plate hero-plate--small">
              <img src={imgSrc('nyse-crowd-1929')} alt="A crowd gathers outside the New York Stock Exchange in October 1929." fetchPriority="high" />
              <figcaption>
                <span>29 October 1929</span>
                <span>Wall Street hears the crash</span>
              </figcaption>
            </figure>
            <div className="hero__seal" aria-hidden="true">
              <Roundel monogram="B" size="xl" tone="paper" />
              <span className="hero__seal-text">
                Est. MMXXVI
                <br />
                Archive No. 01
              </span>
            </div>
          </div>
        </div>
        <div className="container hero__foot">
          <span className="hero__foot-line" aria-hidden="true" />
          <span>Nine journeys · 1865 to today</span>
          <span className="hero__foot-line" aria-hidden="true" />
        </div>
      </section>

      {/* ── I. Featured Historical Stories ──────────────────── */}
      <section className="section section--paper" aria-label="Featured historical stories">
        <div className="container">
          <SectionHeading
            chapter="I"
            eyebrow="Featured historical stories"
            title="Stories worth pausing for"
            lede="Three investigations from the archive: a giant that invented its own disruptor, a decision that cost billions, and a small machine that changed how cities sound."
            action={{ label: 'All case studies', to: '/stories' }}
          />
          <div className="stories-feature">
            <Reveal className="stories-feature__main">
              <StoryCard story={FEATURED_STORIES[0]} variant="feature" />
            </Reveal>
            <div className="stories-feature__side">
              {FEATURED_STORIES.slice(1).map((story, index) => (
                <Reveal key={story.slug} delay={0.08 + index * 0.08}>
                  <StoryCard story={story} variant="row" />
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── II. Explore the World's Brands ──────────────────── */}
      <section className="section section--sand" aria-label="Explore the world's brands">
        <div className="container">
          <SectionHeading
            chapter="II"
            eyebrow="Explore the world’s brands"
            title="Nine companies. Nine very different journeys."
            lede="Some are still standing. Some fell from the top. Open any card to read the full documentary, with chapters, an interactive timeline and pictures from the archive."
            action={{ label: 'Open the full collection', to: '/explore' }}
          />
          <div className="brand-grid">
            {BRANDS.map((brand, index) => (
              <Reveal key={brand.slug} delay={(index % 3) * 0.06} className="brand-grid__cell">
                <BrandCard brand={brand} variant="index" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── III. The Rise of Great Companies ────────────────── */}
      <section className="section section--dark" aria-label="The rise of great companies">
        <div className="container">
          <SectionHeading
            chapter="III"
            eyebrow="The rise of great companies"
            tone="dark"
            title="How giants are built"
            lede="Growth rarely comes from doing what everyone else is doing. These companies found a new way to make, sell or imagine something — and kept going through failure."
            action={{ label: 'See brands still standing', to: '/explore?status=enduring' }}
          />
          <div className="dark-grid dark-grid--four">
            {['apple', 'toyota', 'sony', 'starbucks'].map((slug, index) => {
              const brand = brandBySlug(slug);
              if (!brand) return null;
              return (
                <Reveal key={slug} delay={index * 0.07}>
                  <BrandCard brand={brand} variant="dark" />
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── IV. The Fall of Famous Businesses ───────────────── */}
      <section className="section section--paper" aria-label="The fall of famous businesses">
        <div className="container">
          <SectionHeading
            chapter="IV"
            eyebrow="The fall of famous businesses"
            tone="paper"
            title="What happens when the world changes first"
            lede="Kodak, Blockbuster and Nokia did not lose because they were lazy. Each was excellent at the game it knew — and the game changed."
            action={{ label: 'See the fallen giants', to: '/explore?status=fallen' }}
          />
          <div className="brand-grid brand-grid--three">
            {['kodak', 'blockbuster', 'nokia'].map((slug, index) => {
              const brand = brandBySlug(slug);
              if (!brand) return null;
              return (
                <Reveal key={slug} delay={index * 0.07} className="brand-grid__cell">
                  <BrandCard brand={brand} variant="index" />
                </Reveal>
              );
            })}
          </div>
          <Reveal className="section__footnote">
            <p>
              <Icon name="info" size={18} /> Every failure is examined in the “Challenges and Failures” chapter and tagged in the
              timeline, so you can follow the turning point for yourself.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── V. Founders Who Changed History ─────────────────── */}
      <section className="section section--dark" aria-label="Founders who changed history">
        <div className="container">
          <SectionHeading
            chapter="V"
            eyebrow="Founders who changed history"
            tone="dark"
            title="The people behind the names"
            lede="An inventor, a salesman, a pharmacist, a bank clerk, a loom maker and a Brooklyn boy who sold coffee. Meet the founders who turned ideas into institutions."
            action={{ label: 'All thirteen founders', to: '/founders' }}
          />
          <div className="founder-grid">
            {FEATURED_FOUNDERS.map((founder, index) => (
              <Reveal key={founder.slug} delay={index * 0.06} className="founder-grid__cell">
                <FounderCard founder={founder} tone="dark" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── VI. Products That Changed the World ─────────────── */}
      <section className="section section--paper" aria-label="Products that changed the world">
        <div className="container">
          <SectionHeading
            chapter="VI"
            eyebrow="Products that changed the world"
            tone="paper"
            title="Objects that quietly rewrote daily life"
            lede="A one-dollar camera. A bottle you could recognise in the dark. A music player that fitted in a pocket. Museum labels for the things that changed how we live."
            action={{ label: 'See all museum objects', to: '/objects' }}
          />
          <div className="object-grid object-grid--home">
            {FEATURED_OBJECTS.map((object, index) => (
              <Reveal key={object.id} delay={(index % 4) * 0.05}>
                <ObjectCard object={object} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── VII. Innovations Through the Ages ───────────────── */}
      <section className="section section--dark" aria-label="Innovations through the ages">
        <div className="container">
          <SectionHeading
            chapter="VII"
            eyebrow="Innovations through the ages"
            tone="dark"
            title="A timeline that keeps unfolding"
            lede="From a pharmacist’s syrup in 1886 to a touchscreen computer in 2007. Scroll sideways, or open the full timeline to filter by products, leadership, finance, failures and more."
            action={{ label: 'Open the full timeline', to: '/timeline' }}
          />
          <div className="era-strip" role="list" aria-label="Selected innovation moments, oldest first">
            {ERA_ORDERED.map((event) => (
              <article className="era-card" role="listitem" key={event.id}>
                <Link to={`/brand/${event.brandSlug}#${event.id}`} className="era-card__link">
                  <span className="era-card__year">{event.year}</span>
                  <span className="era-card__title">{event.title}</span>
                  <span className="era-card__text">{event.text}</span>
                  <span className="era-card__meta">
                    {event.brandName}
                    <Icon name="arrowRight" size={16} />
                  </span>
                </Link>
              </article>
            ))}
          </div>
          <p className="era-strip__hint">
            <Icon name="arrowRight" size={16} /> Scroll sideways to travel through time · {ERA_ORDERED.length} of {ALL_EVENTS.length} moments
          </p>
        </div>
      </section>

      {/* ── VIII. Lessons From History ──────────────────────── */}
      <section className="section section--paper" aria-label="Lessons from history">
        <div className="container">
          <SectionHeading
            chapter="VIII"
            eyebrow="Lessons from history"
            tone="paper"
            title="What the past keeps trying to tell us"
            lede="History does not repeat itself exactly, and it does not give simple rules. But patterns appear. These are six lessons the archive keeps returning to."
            action={{ label: 'Read the case studies', to: '/stories' }}
          />
          <div className="lesson-grid">
            {LESSONS.map((lesson, index) => {
              const brand = brandBySlug(lesson.brandSlug);
              return (
                <Reveal key={lesson.id} delay={(index % 3) * 0.06}>
                  <article className="lesson-card">
                    <span className="lesson-card__num" aria-hidden="true">
                      {lesson.number}
                    </span>
                    <h3 className="lesson-card__title">{lesson.title}</h3>
                    <p className="lesson-card__text">{lesson.text}</p>
                    {brand && (
                      <Link to={`/brand/${brand.slug}`} className="text-link lesson-card__link">
                        From the {brand.name} story <Icon name="arrowRight" size={16} />
                      </Link>
                    )}
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── IX. Explore by Industry ─────────────────────────── */}
      <section className="section section--sand" aria-label="Explore by industry">
        <div className="container">
          <SectionHeading
            chapter="IX"
            eyebrow="Explore by industry"
            tone="sand"
            title="Choose a corner of the museum"
            lede="Every industry has its own habits, heroes and blind spots. Pick one to see the journeys that belong to it."
          />
          <div className="industry-grid">
            {INDUSTRIES.map((industry, index) => (
              <Reveal key={industry.name} delay={(index % 4) * 0.05}>
                <Link to={`/explore?industry=${encodeURIComponent(industry.name)}`} className="industry-tile">
                  <span className="industry-tile__icon" aria-hidden="true">
                    <Icon name={industry.icon as IconName} size={26} />
                  </span>
                  <span className="industry-tile__body">
                    <span className="industry-tile__name">{industry.name}</span>
                    <span className="industry-tile__blurb">{industry.blurb}</span>
                    <span className="industry-tile__count">
                      {industry.count} {industry.count === 1 ? 'journey' : 'journeys'} <Icon name="arrowRight" size={15} />
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── X. Explore by Country ───────────────────────────── */}
      <section className="section section--dark" aria-label="Explore by country">
        <div className="container">
          <SectionHeading
            chapter="X"
            eyebrow="Explore by country"
            tone="dark"
            title="History looks different from every shore"
            lede="From Detroit’s factories to Tokyo’s engineering workshops and a Finnish paper mill. Choose a country to follow its companies."
          />
          <div className="country-rows">
            {COUNTRIES.map((country, index) => (
              <Reveal key={country.name} delay={index * 0.07}>
                <Link to={`/explore?country=${encodeURIComponent(country.name)}`} className="country-row">
                  <span className="country-row__index" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <span className="country-row__name">{country.name}</span>
                  <span className="country-row__blurb">{country.blurb}</span>
                  <span className="country-row__count">
                    {country.count} {country.count === 1 ? 'brand' : 'brands'} <Icon name="arrowRight" size={20} />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── XI. Daily Historical Discovery ──────────────────── */}
      <section className="section section--paper" aria-label="Daily historical discovery">
        <div className="container">
          <SectionHeading
            chapter="XI"
            eyebrow="Daily historical discovery"
            tone="paper"
            title="Today’s page from the archive"
            lede="One moment for each day. Come back tomorrow for another."
            action={{ label: 'Open the daily discovery', to: '/discover' }}
          />
          <Reveal>
            <article className="daily-card">
              <div className="daily-card__media">
                {DAILY_EVENT.image && (
                  <img
                    src={imgSrc(DAILY_EVENT.image)}
                    alt={getImage(DAILY_EVENT.image)?.alt ?? ''}
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </div>
              <div className="daily-card__body">
                <p className="eyebrow">
                  <Icon name="calendar" size={15} /> {TODAY_LABEL}
                </p>
                <p className="daily-card__year">{DAILY_EVENT.year}</p>
                <h3 className="daily-card__title">{DAILY_EVENT.title}</h3>
                <p className="daily-card__text">{DAILY_EVENT.text}</p>
                {DAILY_BRAND && (
                  <p className="daily-card__brand">
                    From the <Link to={`/brand/${DAILY_BRAND.slug}`}>{DAILY_BRAND.name}</Link> journey
                  </p>
                )}
                <div className="daily-card__actions">
                  <Link to={`/brand/${DAILY_EVENT.brandSlug}#${DAILY_EVENT.id}`} className="btn btn--primary">
                    Explore this moment <Icon name="arrowRight" size={18} />
                  </Link>
                  <a href={DAILY_EVENT.source.url} target="_blank" rel="noreferrer noopener" className="text-link">
                    Source <Icon name="external" size={15} />
                  </a>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </section>

      {/* ── Closing invitation ──────────────────────────────── */}
      <section className="home-closing" aria-label="Start exploring">
        <div className="container home-closing__inner">
          <p className="eyebrow">The archive is open</p>
          <p className="home-closing__quote">“Every brand has a story. Every story has a lesson.”</p>
          <div className="home-closing__actions">
            <Link to="/explore" className="btn btn--gold">
              Start exploring <Icon name="arrowRight" size={18} />
            </Link>
            <Link to="/researcher" className="btn btn--outline-light">
              <Icon name="sparkle" size={18} /> Ask the Researcher
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
