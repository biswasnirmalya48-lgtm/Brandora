import { useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import type { Story } from '../data/types';
import { brandBySlug, storyBySlug } from '../data';
import { usePrefs } from '../lib/settings';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { ArchiveImage } from '../components/ArchiveImage';
import { ReadingBar, type ReadingChapter } from '../components/ReadingBar';
import { BookmarkButton } from '../components/BookmarkButton';
import { BrandCard } from '../components/BrandCard';
import { Icon } from '../components/Icon';

export function StoryPage() {
  const { slug = '' } = useParams();
  const story = storyBySlug(slug);
  if (!story) return <Navigate to="/not-found" replace />;
  return <StoryArticle key={story.slug} story={story} />;
}

function StoryArticle({ story }: { story: Story }) {
  const { settings } = usePrefs();
  const articleRef = useRef<HTMLDivElement>(null);
  const brand = brandBySlug(story.brandSlug);
  const relatedBrands = story.related.map(brandBySlug).filter((b): b is NonNullable<typeof b> => Boolean(b));

  const chapters: ReadingChapter[] = [];
  story.body.forEach((block, index) => {
    if (block.type === 'h') {
      chapters.push({
        id: `story-${index}`,
        number: String(chapters.length + 1).padStart(2, '0'),
        title: block.text,
      });
    }
  });

  const bookmark = {
    id: `story:${story.slug}`,
    kind: 'story' as const,
    title: story.title,
    subtitle: story.kicker,
    path: `/stories/${story.slug}`,
    image: story.image,
  };

  let firstParagraphSeen = false;

  return (
    <Page reading className="story-page">
      <ReadingBar
        bookmark={bookmark}
        back={{ label: 'All case studies', to: '/stories' }}
        chapters={chapters}
        getSpeechText={() => articleRef.current?.innerText ?? ''}
      />

      <header className="story-hero">
        <div className="container container--narrow">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/stories">
              <Icon name="arrowLeft" size={15} /> Case studies
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{story.kicker.replace(/^Case study ·\s*/, '')}</span>
          </nav>
          <p className="eyebrow">
            {story.kicker} · {story.era}
          </p>
          <AnimatedHeading as="h1" text={story.title} className="story-hero__title" />
          <p className="story-hero__standfirst">{story.standfirst}</p>
          <div className="story-hero__meta">
            <span>
              <Icon name="clock" size={16} /> {story.readingMinutes} min read
            </span>
            {brand && (
              <span>
                Companion to the <Link to={`/brand/${brand.slug}`}>{brand.name}</Link> journey
              </span>
            )}
            <BookmarkButton item={bookmark} variant="ghost" />
          </div>
        </div>
        <div className="container story-hero__media">
          <ArchiveImage id={story.image} variant="frame" priority ratio="16 / 9" />
        </div>
      </header>

      <article className="story-body container container--narrow" ref={articleRef}>
        {settings.easyRead && (
          <p className="easy-read">
            <strong>In short:</strong> {story.standfirst}
          </p>
        )}

        {story.body.map((block, index) => {
          if (block.type === 'h') {
            const chapter = chapters.find((c) => c.id === `story-${index}`);
            return (
              <h2 key={index} id={chapter ? `chapter-${chapter.id}` : undefined} className="story-h2">
                {chapter && (
                  <span className="story-h2__num" aria-hidden="true">
                    {chapter.number}
                  </span>
                )}
                <span>{block.text}</span>
              </h2>
            );
          }
          if (block.type === 'quote') {
            return (
              <blockquote key={index} className="pullquote">
                <span className="pullquote__mark" aria-hidden="true">
                  <Icon name="quote" size={28} />
                </span>
                <p>{block.text}</p>
                {block.by && <footer>— {block.by}</footer>}
              </blockquote>
            );
          }
          if (block.type === 'note') {
            return (
              <aside key={index} className="story-note">
                <p className="eyebrow">{block.title}</p>
                <p>{block.text}</p>
              </aside>
            );
          }
          if (block.type === 'list') {
            return (
              <ul key={index} className="story-list">
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            );
          }
          const isFirst = !firstParagraphSeen;
          if (isFirst) firstParagraphSeen = true;
          return (
            <p key={index} className={isFirst ? 'dropcap story-opening' : undefined}>
              {block.text}
            </p>
          );
        })}

        <Reveal className="story-takeaways">
          <h2 className="brand-related__title">What the story teaches</h2>
          <div className="takeaway-grid">
            {story.takeaways.map((item, index) => (
              <div className="takeaway-card" key={item.title}>
                <span className="takeaway-card__num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <div className="sources-box">
          <h2 className="brand-related__title">Sources & further reading</h2>
          <ul className="sources-list">
            {story.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer noopener">
                  {source.label} <Icon name="external" size={14} className="inline-icon" />
                </a>
              </li>
            ))}
          </ul>
          <p className="sources-note">
            This case study is an interpretation built from the archive. Dates and figures are simplified for general readers.
          </p>
        </div>
      </article>

      <section className="section story-related" aria-label="Continue exploring">
        <div className="container">
          {brand && (
            <div className="brand-related__group">
              <h2 className="brand-related__title">The full journey</h2>
              <BrandCard brand={brand} variant="index" />
            </div>
          )}
          {relatedBrands.length > 0 && (
            <div className="brand-related__group">
              <h2 className="brand-related__title">Related journeys</h2>
              <div className="related-grid">
                {relatedBrands.map((item) => (
                  <BrandCard key={item.slug} brand={item} variant="compact" />
                ))}
              </div>
            </div>
          )}
          <div className="story-related__more">
            <Link to="/stories" className="btn btn--ghost">
              <Icon name="arrowLeft" size={18} /> All case studies
            </Link>
            <Link to="/timeline" className="btn btn--primary">
              Open the full timeline <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
