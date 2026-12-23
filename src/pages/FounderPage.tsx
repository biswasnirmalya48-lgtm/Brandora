import { useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import type { Founder } from '../data/types';
import { brandBySlug, founderBySlug } from '../data';
import { imgSrc, imgSrcSet } from '../data/images';
import { usePrefs } from '../lib/settings';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { ReadingBar } from '../components/ReadingBar';
import { Timeline } from '../components/Timeline';
import { SectionHeading } from '../components/SectionHeading';
import { BrandCard } from '../components/BrandCard';
import { BookmarkButton } from '../components/BookmarkButton';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

export function FounderPage() {
  const { slug = '' } = useParams();
  const founder = founderBySlug(slug);
  if (!founder) return <Navigate to="/not-found" replace />;
  return <FounderProfile key={founder.slug} founder={founder} />;
}

function FounderProfile({ founder }: { founder: Founder }) {
  const { settings } = usePrefs();
  const articleRef = useRef<HTMLDivElement>(null);
  const brands = founder.brandSlugs.map(brandBySlug).filter((b): b is NonNullable<typeof b> => Boolean(b));
  const primaryBrand = brands[0];
  const born = founder.born?.split(',')[0];
  const died = founder.died?.split(',')[0];
  const life = born && died ? `${born} – ${died}` : born ? `Born ${born}` : '';

  const bookmark = {
    id: `founder:${founder.slug}`,
    kind: 'founder' as const,
    title: founder.name,
    subtitle: founder.role,
    path: `/founder/${founder.slug}`,
    image: founder.image,
  };

  return (
    <Page reading className="founder-page">
      <ReadingBar
        bookmark={bookmark}
        back={{ label: 'All founders', to: '/founders' }}
        getSpeechText={() => articleRef.current?.innerText ?? ''}
      />

      <header className="founder-hero">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/founders">
              <Icon name="arrowLeft" size={15} /> Founders
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{founder.name}</span>
          </nav>

          <div className="founder-hero__grid">
            <div className="founder-hero__portrait">
              {founder.image ? (
                <figure className="founder-portrait">
                  <img src={imgSrc(founder.image)} srcSet={imgSrcSet(founder.image)} sizes="(max-width: 1020px) 320px, 360px" alt={`Portrait of ${founder.name}`} fetchPriority="high" decoding="async" />
                </figure>
              ) : (
                <span className="founder-portrait founder-portrait--placeholder" aria-hidden="true">
                  {founder.name
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </span>
              )}
              {founder.image && <p className="founder-hero__credit">Portrait from Wikimedia Commons · see sources below</p>}
            </div>

            <div className="founder-hero__copy">
              <p className="eyebrow">Founder profile · {founder.country}</p>
              <AnimatedHeading as="h1" text={founder.name} className="founder-hero__title" />
              <p className="founder-hero__role">{founder.role}</p>
              {life && <p className="founder-hero__life">{life}</p>}
              <p className="founder-hero__summary">{founder.summary}</p>
              {founder.quote && (
                <blockquote className="founder-hero__quote">
                  <p>“{founder.quote}”</p>
                  <footer>— {founder.name}</footer>
                </blockquote>
              )}
              <div className="profile-hero__actions">
                {primaryBrand && (
                  <Link to={`/brand/${primaryBrand.slug}`} className="btn btn--primary">
                    Open the {primaryBrand.name} story <Icon name="arrowRight" size={18} />
                  </Link>
                )}
                <BookmarkButton item={bookmark} variant="ghost" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="profile-intro" aria-label="About the founder">
        <div className="container container--narrow" ref={articleRef}>
          <Reveal>
            <p className="eyebrow">The person in brief</p>
            <p className="profile-intro__lead dropcap">{founder.intro[0]}</p>
            <p>{founder.intro[1]}</p>
            {settings.easyRead && (
              <p className="easy-read">
                <strong>In short:</strong> {founder.summary}
              </p>
            )}
          </Reveal>
        </div>
      </section>

      <section className="section founder-timeline" aria-label="Key moments">
        <div className="container">
          <SectionHeading
            eyebrow="Key moments"
            title={`${founder.name}: a life in dates`}
            lede="Click a year to open its picture and source. Use the filters to follow a theme."
          />
          <Timeline
            events={founder.timeline}
            showFilters
            jump="years"
            brandSlug={founder.brandSlugs[0]}
          />
        </div>
      </section>

      <section className="section founder-lessons" aria-label="Lessons">
        <div className="container">
          <SectionHeading
            eyebrow="What we can learn"
            title="Ideas that outlasted the person"
            lede="These are interpretations drawn from the founder’s record, not proven rules."
          />
          <div className="founder-lessons__grid">
            {founder.lessons.map((lesson, index) => (
              <Reveal key={lesson.title} delay={index * 0.06}>
                <article className="lesson-card">
                  <span className="lesson-card__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="lesson-card__title">{lesson.title}</h3>
                  <p className="lesson-card__text">{lesson.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section founder-brands" aria-label="Brands in this story">
        <div className="container">
          <h2 className="brand-related__title">The company in this story</h2>
          <div className="related-grid">
            {brands.map((brand) => (
              <BrandCard key={brand.slug} brand={brand} variant="compact" />
            ))}
          </div>
          <div className="sources-box">
            <h2 className="brand-related__title">Sources & further reading</h2>
            <ul className="sources-list">
              {founder.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer noopener">
                    {source.label} <Icon name="external" size={14} className="inline-icon" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <NextLink to="/founders" label="Meet more founders" />
    </Page>
  );
}
