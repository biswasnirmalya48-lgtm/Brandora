import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KEY_EVENTS, CATEGORY_LABELS, brandBySlug } from '../data';
import { imgSrc, imgSrcSet } from '../data/images';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { ArchiveImage } from '../components/ArchiveImage';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

const TODAY = new Date();
const DAY_OF_YEAR = Math.floor((TODAY.getTime() - new Date(TODAY.getFullYear(), 0, 0).getTime()) / 86_400_000);
const POOL = KEY_EVENTS.filter((event) => Boolean(event.image));
const TODAY_LABEL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(TODAY);

export function DiscoverPage() {
  const [offset, setOffset] = useState(0);
  const event = POOL[(DAY_OF_YEAR + offset) % POOL.length];
  const brand = event.brandSlug ? brandBySlug(event.brandSlug) : undefined;
  const upcoming = [1, 2, 3].map((step) => POOL[(DAY_OF_YEAR + offset + step) % POOL.length]);

  return (
    <Page className="discover-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Daily historical discovery</p>
          <AnimatedHeading as="h1" text="A page a day from the archive" className="page-hero__title" />
          <p className="page-hero__lede">
            Every day, Brandora opens one moment from business history. Today’s page is chosen from the key moments in the archive.
            Come back tomorrow for another, or step forward now.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="Today's discovery">
        <div className="container">
          <Reveal>
            <article className="discover-card">
              <div className="discover-card__media">
                {event.image && <ArchiveImage id={event.image} variant="plate" priority sizes="(max-width: 1020px) 92vw, 46vw" />}
              </div>
              <div className="discover-card__body">
                <p className="eyebrow">
                  <Icon name="calendar" size={15} /> {offset === 0 ? 'Today’s discovery' : 'Another discovery'} · {TODAY_LABEL}
                </p>
                <p className="discover-card__year">{event.year}</p>
                <div className="discover-card__tags">
                  <span className="cat-tag" data-cat={event.category}>
                    {CATEGORY_LABELS[event.category]}
                  </span>
                  {event.importance === 3 && (
                    <span className="key-tag">
                      <Icon name="sparkle" size={13} /> Key moment
                    </span>
                  )}
                </div>
                <h2 className="discover-card__title">{event.title}</h2>
                <p className="discover-card__text">{event.text}</p>
                {brand && (
                  <p className="discover-card__from">
                    From the <Link to={`/brand/${brand.slug}`}>{brand.name}</Link> journey — {brand.tagline}
                  </p>
                )}
                <div className="discover-card__actions">
                  <Link to={`/brand/${event.brandSlug}#${event.id}`} className="btn btn--primary">
                    Open this moment <Icon name="arrowRight" size={18} />
                  </Link>
                  <button type="button" className="btn btn--ghost" onClick={() => setOffset((value) => value + 1)}>
                    <Icon name="sparkle" size={18} /> Another discovery
                  </button>
                  {offset > 0 && (
                    <button type="button" className="btn btn--ghost" onClick={() => setOffset(0)}>
                      Back to today
                    </button>
                  )}
                </div>
                <p className="discover-card__source">
                  Source:{' '}
                  <a href={event.source.url} target="_blank" rel="noreferrer noopener">
                    {event.source.label} <Icon name="external" size={13} className="inline-icon" />
                  </a>
                </p>
              </div>
            </article>
          </Reveal>

          <div className="discover-more">
            <SectionHeading
              eyebrow="Waiting in the archive"
              title="Next discoveries"
              lede="Three more moments that follow today’s page."
              action={{ label: 'Full timeline', to: '/timeline' }}
            />
            <div className="discover-more__grid">
              {upcoming.map((item) => (
                <Link key={item.id} to={`/brand/${item.brandSlug}#${item.id}`} className="discover-mini">
                  <span className="discover-mini__media">
                    <img src={imgSrc(item.image ?? '', 480)} srcSet={imgSrcSet(item.image ?? '')} sizes="(max-width: 560px) 92vw, (max-width: 760px) 46vw, 30vw" alt="" loading="lazy" decoding="async" />
                  </span>
                  <span className="discover-mini__year">{item.year}</span>
                  <span className="discover-mini__title">{item.title}</span>
                  <span className="discover-mini__brand">{item.brandName}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
      <NextLink to="/timeline" label="Open the full timeline" />
    </Page>
  );
}
