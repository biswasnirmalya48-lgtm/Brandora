import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IMAGE_LIST, KIND_LABELS, imageUsage, type ImageKind } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { ArchiveImage } from '../components/ArchiveImage';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

const KINDS = Object.keys(KIND_LABELS) as ImageKind[];

export function ArchivePage() {
  const [kind, setKind] = useState<ImageKind | 'all'>('all');

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: IMAGE_LIST.length };
    for (const image of IMAGE_LIST) result[image.kind] = (result[image.kind] ?? 0) + 1;
    return result;
  }, []);

  const items = useMemo(() => {
    const list = kind === 'all' ? IMAGE_LIST : IMAGE_LIST.filter((image) => image.kind === kind);
    return [...list].sort((a, b) => a.id.localeCompare(b.id));
  }, [kind]);

  return (
    <Page className="archive-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">The image archive</p>
          <AnimatedHeading as="h1" text="A museum wall of historical images" className="page-hero__title" />
          <p className="page-hero__lede">
            Photographs, portraits, objects, advertisements and documents from the stories. Every image is authentic archival
            material from Wikimedia Commons, with a caption, date, creator and licence. Brandora uses no AI-generated photographs.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="Image archive">
        <div className="container">
          <div className="archive-controls">
            <div className="chip-row" role="group" aria-label="Filter images by kind">
              <button
                type="button"
                className={`chip ${kind === 'all' ? 'is-active' : ''}`}
                aria-pressed={kind === 'all'}
                onClick={() => setKind('all')}
              >
                All images <span className="chip__count">{counts.all}</span>
              </button>
              {KINDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${kind === item ? 'is-active' : ''}`}
                  aria-pressed={kind === item}
                  onClick={() => setKind(item)}
                >
                  {KIND_LABELS[item]} <span className="chip__count">{counts[item] ?? 0}</span>
                </button>
              ))}
            </div>
            <p className="archive-count" role="status" aria-live="polite">
              Showing {items.length} of {IMAGE_LIST.length} images
            </p>
          </div>

          <div className="archive-columns">
            {items.map((image, index) => {
              const uses = imageUsage(image.id);
              return (
                <Reveal key={image.id} delay={(index % 3) * 0.04} className="archive-item">
                  <ArchiveImage
                    id={image.id}
                    variant="frame"
                    showCaption={false}
                    ratio="4 / 3"
                    sizes="(max-width: 560px) 92vw, (max-width: 1020px) 46vw, 31vw"
                  />
                  <div className="archive-item__caption">
                    <p className="archive-item__text">{image.caption}</p>
                    <p className="archive-item__meta">
                      {image.dateLabel} · {image.creator} ·{' '}
                      {image.licenseUrl ? (
                        <a href={image.licenseUrl} target="_blank" rel="noreferrer noopener">
                          {image.license}
                        </a>
                      ) : (
                        image.license
                      )}
                    </p>
                    <p className="archive-item__meta">
                      <a href={image.sourceUrl} target="_blank" rel="noreferrer noopener">
                        View source on {image.sourceName} <Icon name="external" size={13} className="inline-icon" />
                      </a>
                    </p>
                    {uses.length > 0 && (
                      <p className="archive-item__uses">
                        Appears in:{' '}
                        {uses.slice(0, 3).map((use, i) => (
                          <span key={use.path + use.label}>
                            {i > 0 && ', '}
                            <Link to={use.path}>{use.label}</Link>
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>

          <div className="collection-note">
            <p>
              <Icon name="info" size={18} /> Copyright note: public domain images are free of known restrictions. Creative Commons
              images are used with attribution to their creators, as shown. Brand names and logos remain the property of their
              owners. Brandora is an educational project.
            </p>
          </div>
        </div>
      </section>
      <NextLink to="/about" label="About the sources" />
    </Page>
  );
}
