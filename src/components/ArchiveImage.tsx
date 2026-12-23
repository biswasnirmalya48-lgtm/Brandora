import { useState, type ReactNode } from 'react';
import { getImage, imgFull, imgSrc, imgSrcSet } from '../data/images';
import { Icon } from './Icon';
import { Modal } from './Modal';

type Variant = 'plate' | 'frame' | 'plain';

interface ArchiveImageProps {
  id: string;
  variant?: Variant;
  /** CSS aspect-ratio, e.g. "4 / 3". Sensible defaults are chosen from the image shape. */
  ratio?: string;
  className?: string;
  showCaption?: boolean;
  /** Browser sizes hint, so it picks the smallest useful file. */
  sizes?: string;
  priority?: boolean;
  /** Extra content shown under the caption of a plate (for example, usage links). */
  children?: ReactNode;
}

function defaultRatio(width: number, height: number): string {
  if (height > width * 1.12) return '4 / 5';
  if (width / height >= 1.9) return '2 / 1';
  return '3 / 2';
}

/**
 * Museum-style image display. Every image carries a caption, date, creator,
 * licence and a link to its source on Wikimedia Commons. Clicking opens a lightbox.
 */
export function ArchiveImage({
  id,
  variant = 'plate',
  ratio,
  className = '',
  showCaption = true,
  sizes,
  priority = false,
  children,
}: ArchiveImageProps) {
  const meta = getImage(id);
  const [open, setOpen] = useState(false);
  if (!meta) return null;

  const aspect = ratio ?? (variant === 'frame' ? '4 / 3' : defaultRatio(meta.width, meta.height));
  const contain = meta.kind === 'advertisement' || meta.kind === 'document';
  const alt = meta.alt || meta.caption;
  const loading = priority ? 'eager' : 'lazy';
  const sizesHint = sizes ?? (variant === 'frame' ? '(max-width: 560px) 92vw, (max-width: 1020px) 46vw, 31vw' : '(max-width: 720px) 92vw, (max-width: 1020px) 60vw, 46vw');
  const fetchPriority = priority ? ('high' as const) : undefined;
  const licenseNode = meta.licenseUrl ? (
    <a href={meta.licenseUrl} target="_blank" rel="noreferrer noopener">
      {meta.license}
    </a>
  ) : (
    <span>{meta.license}</span>
  );

  const lightbox = (
    <Modal open={open} onClose={() => setOpen(false)} label={`Image: ${meta.caption}`} className="lightbox-modal">
      <div className="lightbox">
        <button type="button" className="icon-btn lightbox__close" onClick={() => setOpen(false)} data-autofocus aria-label="Close image">
          <Icon name="close" size={24} />
        </button>
        <figure className="lightbox__figure">
          <div className="lightbox__media">
            <img src={imgFull(id)} alt={alt} width={meta.width} height={meta.height} decoding="async" />
          </div>
          <figcaption className="lightbox__caption">
            <p className="lightbox__title">{meta.caption}</p>
            <p className="lightbox__meta">
              {meta.dateLabel} · {meta.creator} · {licenseNode}
            </p>
            <p className="lightbox__meta">
              Source:{' '}
              <a href={meta.sourceUrl} target="_blank" rel="noreferrer noopener">
                {meta.sourceName} <Icon name="external" size={13} className="inline-icon" />
              </a>
            </p>
          </figcaption>
        </figure>
      </div>
    </Modal>
  );

  if (variant === 'frame') {
    return (
      <figure className={`img-frame ${className}`.trim()}>
        <button
          type="button"
          className="img-frame__media"
          style={{ aspectRatio: aspect }}
          onClick={() => setOpen(true)}
          aria-label={`Enlarge image: ${meta.caption}`}
        >
          <img
            src={imgSrc(id)}
            srcSet={imgSrcSet(id)}
            sizes={sizesHint}
            alt={alt}
            width={meta.width}
            height={meta.height}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            className={contain ? 'is-contain' : ''}
          />
          <span className="img-frame__zoom" aria-hidden="true">
            <Icon name="search" size={18} />
          </span>
        </button>
        {showCaption && (
          <figcaption className="img-frame__caption">
            <span className="img-frame__text">{meta.caption}</span>
            <span className="img-frame__meta">
              {meta.dateLabel} · {meta.creator} · {licenseNode}
            </span>
          </figcaption>
        )}
        {lightbox}
      </figure>
    );
  }

  if (variant === 'plain') {
    return (
      <figure className={`img-plain ${className}`.trim()}>
        <img
          src={imgSrc(id)}
          srcSet={imgSrcSet(id)}
          sizes={sizesHint}
          alt={alt}
          width={meta.width}
          height={meta.height}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
        />
        {showCaption && (
          <figcaption>
            {meta.caption} <span className="muted">({meta.dateLabel} · {meta.creator} · {meta.license})</span>
          </figcaption>
        )}
      </figure>
    );
  }

  // Museum plate
  return (
    <figure className={`plate ${className}`.trim()}>
      <button
        type="button"
        className="plate__media"
        style={{ aspectRatio: aspect }}
        onClick={() => setOpen(true)}
        aria-label={`Enlarge image: ${meta.caption}`}
      >
        <img
          src={imgSrc(id)}
          srcSet={imgSrcSet(id)}
          sizes={sizesHint}
          alt={alt}
          width={meta.width}
          height={meta.height}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          className={contain ? 'is-contain' : ''}
        />
        <span className="plate__zoom" aria-hidden="true">
          <Icon name="search" size={16} /> Enlarge
        </span>
      </button>
      {showCaption && (
        <figcaption className="plate__caption">
          <span className="plate__text">{meta.caption}</span>
          <span className="plate__meta">
            {meta.dateLabel} · {meta.creator} · {licenseNode} ·{' '}
            <a href={meta.sourceUrl} target="_blank" rel="noreferrer noopener">
              {meta.sourceName}
            </a>
          </span>
          {children}
        </figcaption>
      )}
      {lightbox}
    </figure>
  );
}
