import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import type { Brand } from '../data/types';
import { BRANDS, brandBySlug, founderBySlug, storyBySlug } from '../data';
import { imgSrc, imgSrcSet } from '../data/images';
import { usePrefs } from '../lib/settings';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { ArchiveImage } from '../components/ArchiveImage';
import { ReadingBar } from '../components/ReadingBar';
import { Timeline } from '../components/Timeline';
import { SectionHeading } from '../components/SectionHeading';
import { BrandCard } from '../components/BrandCard';
import { StoryCard } from '../components/StoryCard';
import { BookmarkButton } from '../components/BookmarkButton';
import { Roundel } from '../components/Ornament';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

export function BrandPage() {
  const { slug = '' } = useParams();
  const brand = brandBySlug(slug);
  if (!brand) return <Navigate to="/not-found" replace />;
  return <BrandStory key={brand.slug} brand={brand} />;
}

function BrandStory({ brand }: { brand: Brand }) {
  const { settings } = usePrefs();
  const [activeChapter, setActiveChapter] = useState(brand.chapters[0]?.id ?? '');

  // Track which chapter is being read (for the contents list and read-aloud).
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.chapter'));
    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        let best: IntersectionObserverEntry | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) best = entry;
        }
        if (best) setActiveChapter(best.target.id.replace(/^chapter-/, ''));
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.2, 0.5] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [brand.slug]);

  const getSpeechText = useCallback(() => {
    const chapter = brand.chapters.find((c) => c.id === activeChapter) ?? brand.chapters[0];
    if (!chapter) return '';
    return `${chapter.title}. ${chapter.body.join(' ')}`;
  }, [activeChapter, brand]);

  const bookmark = {
    id: `brand:${brand.slug}`,
    kind: 'brand' as const,
    title: brand.name,
    subtitle: brand.tagline,
    path: `/brand/${brand.slug}`,
    image: brand.heroImage,
  };

  const founders = brand.founderSlugs.map(founderBySlug).filter((f): f is NonNullable<typeof f> => Boolean(f));
  const story = brand.storySlug ? storyBySlug(brand.storySlug) : undefined;
  const related = brand.related.map(brandBySlug).filter((b): b is Brand => Boolean(b));
  const nextBrand = BRANDS[(BRANDS.findIndex((item) => item.slug === brand.slug) + 1) % BRANDS.length];

  return (
    <Page reading className="brand-page">
      <ReadingBar
        bookmark={bookmark}
        back={{ label: 'All brands', to: '/explore' }}
        chapters={brand.chapters.map((c) => ({ id: c.id, number: c.number, title: c.title }))}
        getSpeechText={getSpeechText}
      />

      {/* ── Profile hero ─────────────────────────────────────── */}
      <header className="profile-hero">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/explore">
              <Icon name="arrowLeft" size={15} /> Explore
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{brand.name}</span>
          </nav>

          <div className="profile-hero__grid">
            <div className="profile-hero__copy">
              <p className="eyebrow">Brand journey · {brand.industries.join(' · ')}</p>
              <AnimatedHeading as="h1" text={brand.name} className="profile-hero__title" />
              <p className="profile-hero__tagline">{brand.tagline}</p>
              <p className="profile-hero__summary">{brand.summary}</p>
              <div className="profile-hero__actions">
                <a href={`#chapter-${brand.chapters[0]?.id ?? 'beginning'}`} className="btn btn--primary">
                  Begin the story <Icon name="arrowRight" size={18} />
                </a>
                <a href="#timeline" className="btn btn--ghost">
                  Jump to the timeline
                </a>
                <BookmarkButton item={bookmark} variant="ghost" />
              </div>
            </div>

            <div className="profile-hero__visual">
              <ArchiveImage id={brand.heroImage} variant="plate" priority sizes="(max-width: 1020px) 92vw, 44vw" />
              <span className="profile-hero__seal">
                <Roundel monogram={brand.monogram} size="xl" tone="paper" label={`${brand.name} monogram`} />
              </span>
            </div>
          </div>

          <dl className="profile-hero__facts">
            <div>
              <dt>Founded</dt>
              <dd>{brand.foundedLabel}</dd>
            </div>
            <div>
              <dt>Country</dt>
              <dd>{brand.country}</dd>
            </div>
            <div>
              <dt>Founders</dt>
              <dd>{brand.founders.join(', ')}</dd>
            </div>
            <div>
              <dt>Industry</dt>
              <dd>{brand.industries.join(', ')}</dd>
            </div>
            <div>
              <dt>Outcome</dt>
              <dd>
                <span className={`status-dot status-dot--${brand.status}`} aria-hidden="true" />
                {brand.outcomeLabel}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {/* ── Editorial introduction ───────────────────────────── */}
      <section className="profile-intro" aria-label="Introduction">
        <div className="container container--narrow">
          <Reveal>
            <p className="eyebrow">The story in brief</p>
            <p className="profile-intro__lead dropcap">{brand.intro[0]}</p>
            <p>{brand.intro[1]}</p>
            {settings.easyRead && (
              <p className="easy-read">
                <strong>In short:</strong> {brand.summary}
              </p>
            )}
          </Reveal>

          <Reveal className="profile-meta-card">
            <h2 className="profile-meta-card__title">At a glance</h2>
            <dl className="profile-meta-card__list">
              {brand.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ── Chapters ─────────────────────────────────────────── */}
      <section className="chapters-section" aria-label="Chapters of the story">
        <div className="container chapter-layout">
          <aside className="chapter-aside" aria-label="Contents">
            <div className="chapter-aside__inner">
              <p className="eyebrow">Contents</p>
              <nav aria-label="Jump to a chapter">
                <ol className="chapter-nav">
                  {brand.chapters.map((chapter) => (
                    <li key={chapter.id}>
                      <a
                        href={`#chapter-${chapter.id}`}
                        className={`chapter-nav__link ${activeChapter === chapter.id ? 'is-active' : ''}`}
                        aria-current={activeChapter === chapter.id ? 'location' : undefined}
                      >
                        <span className="chapter-nav__num">{chapter.number}</span>
                        <span>{chapter.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
              <p className="chapter-aside__note">
                <Icon name="clock" size={15} /> About {brand.readingMinutes} minutes for all chapters
              </p>
              <p className="chapter-aside__note">
                <Icon name="type" size={15} /> Change text size, reading mode or easy-read summaries in <strong>Reading settings</strong>.
              </p>
            </div>
          </aside>

          <div className="chapters">
            {brand.chapters.map((chapter, index) => (
              <article
                key={chapter.id}
                id={`chapter-${chapter.id}`}
                className="chapter"
                aria-labelledby={`chapter-title-${chapter.id}`}
              >
                <header className="chapter__head">
                  <span className="chapter__num" aria-hidden="true">
                    {chapter.number}
                  </span>
                  <div>
                    <p className="eyebrow">Chapter {chapter.number}</p>
                    <h2 id={`chapter-title-${chapter.id}`} className="chapter__title">
                      {chapter.title}
                    </h2>
                  </div>
                </header>

                {settings.easyRead && chapter.simple && (
                  <p className="easy-read">
                    <strong>In short:</strong> {chapter.simple}
                  </p>
                )}

                {chapter.image && (
                  <div className="chapter__figure">
                    <ArchiveImage id={chapter.image} variant="plate" ratio="3 / 2" sizes="(max-width: 1020px) 92vw, 58vw" />
                  </div>
                )}

                <div className="prose">
                  {chapter.body.map((paragraph, i) => (
                    <p key={i} className={i === 0 ? 'dropcap' : undefined}>
                      {paragraph}
                    </p>
                  ))}
                  {chapter.quote && (
                    <blockquote className="pullquote">
                      <span className="pullquote__mark" aria-hidden="true">
                        <Icon name="quote" size={28} />
                      </span>
                      <p>{chapter.quote}</p>
                      {chapter.quoteBy && <footer>— {chapter.quoteBy}</footer>}
                    </blockquote>
                  )}
                </div>

                <p className="chapter__footer">
                  <a href={`#chapter-${brand.chapters[0]?.id ?? 'beginning'}`} className="back-top">
                    <Icon name="arrowUp" size={15} /> Back to chapter one
                  </a>
                  <span className="chapter__pages" aria-hidden="true">
                    {index + 1} / {brand.chapters.length}
                  </span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Interactive timeline ─────────────────────────────── */}
      <section className="section brand-timeline" id="timeline" aria-label="Interactive timeline">
        <div className="container">
          <SectionHeading
            eyebrow="The journey, year by year"
            title={`${brand.name}: the timeline`}
            lede="Scroll to reveal each moment. Click a year to open its picture and source, or filter the moments by type."
          />
          <Timeline events={brand.timeline} showFilters brandSlug={brand.slug} jump="years" />
        </div>
      </section>

      {/* ── Image gallery ────────────────────────────────────── */}
      <section className="section brand-gallery" id="gallery" aria-label="Image archive for this brand">
        <div className="container">
          <SectionHeading
            eyebrow="Image archive"
            title="Pictures from the story"
            lede="Historical photographs, objects and advertisements. Click any picture to enlarge it and read its full credit."
            action={{ label: 'Full image archive', to: '/archive' }}
          />
          <div className="gallery-grid">
            {brand.gallery.map((id, index) => (
              <Reveal key={id} delay={(index % 3) * 0.05}>
                <ArchiveImage id={id} variant="frame" sizes="(max-width: 560px) 92vw, (max-width: 1020px) 46vw, 31vw" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Lessons ──────────────────────────────────────────── */}
      <section className="section brand-lessons" id="lessons" aria-label="Lessons from history">
        <div className="container">
          <SectionHeading
            eyebrow="Lessons from history"
            title="What this story teaches"
            lede="History does not give simple rules. It offers patterns. These are the patterns this journey keeps returning to."
          />
          <ol className="brand-lessons__list">
            {brand.lessons.map((lesson, index) => (
              <li key={lesson} className="brand-lessons__item">
                <Reveal delay={index * 0.05} className="brand-lessons__card">
                  <span className="brand-lessons__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p>{lesson}</p>
                </Reveal>
              </li>
            ))}
          </ol>
          <Reveal className="legacy-card">
            <p className="eyebrow">Legacy</p>
            <p className="legacy-card__text">{brand.legacy}</p>
          </Reveal>
        </div>
      </section>

      {/* ── People, case study, related, sources ─────────────── */}
      <section className="section brand-related" aria-label="Continue exploring">
        <div className="container">
          {founders.length > 0 && (
            <div className="brand-related__group">
              <h2 className="brand-related__title">The people in this story</h2>
              <div className="founder-link-row">
                {founders.map((founder) => (
                  <Link key={founder.slug} to={`/founder/${founder.slug}`} className="founder-chip">
                    {founder.image ? (
                      <img src={imgSrc(founder.image, 480)} srcSet={imgSrcSet(founder.image)} sizes="54px" alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className="founder-chip__placeholder" aria-hidden="true">
                        {founder.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                    )}
                    <span className="founder-chip__text">
                      <strong>{founder.name}</strong>
                      <small>{founder.role}</small>
                    </span>
                    <Icon name="arrowRight" size={18} />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {story && (
            <div className="brand-related__group">
              <h2 className="brand-related__title">Go deeper</h2>
              <StoryCard story={story} variant="row" />
            </div>
          )}

          {related.length > 0 && (
            <div className="brand-related__group">
              <h2 className="brand-related__title">Related journeys</h2>
              <div className="related-grid">
                {related.map((item) => (
                  <BrandCard key={item.slug} brand={item} variant="compact" />
                ))}
              </div>
            </div>
          )}

          <div className="sources-box" id="sources">
            <h2 className="brand-related__title">Sources & further reading</h2>
            <ul className="sources-list">
              {brand.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer noopener">
                    {source.label} <Icon name="external" size={14} className="inline-icon" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="sources-note">
              Brandora is an educational archive. Dates and figures are simplified for general readers; follow the sources for full
              detail. Every timeline moment also carries its own source link.
            </p>
          </div>
        </div>
      </section>
      <NextLink to={`/brand/${nextBrand.slug}`} label={`Read ${nextBrand.name}’s story`} />
    </Page>
  );
}
