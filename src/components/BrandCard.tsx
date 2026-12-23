import { Link } from 'react-router-dom';
import type { Brand } from '../data/types';
import { STATUS_LABELS } from '../data';
import { imgSrc, imgSrcSet } from '../data/images';
import { Icon } from './Icon';

export function OutcomeTag({ brand }: { brand: Brand }) {
  return (
    <span className={`outcome-tag outcome-tag--${brand.status}`}>
      <span className="outcome-tag__dot" aria-hidden="true" />
      {STATUS_LABELS[brand.status]}
    </span>
  );
}

function foundedYear(label: string, fallback: string): string {
  const match = label.match(/\b(1[89]\d\d|20\d\d)\b/);
  return match ? match[1] : fallback;
}

export function BrandCard({
  brand,
  variant = 'index',
}: {
  brand: Brand;
  variant?: 'index' | 'dark' | 'compact' | 'feature';
}) {
  if (variant === 'compact') {
    return (
      <Link to={`/brand/${brand.slug}`} className="bcard-compact">
        <span className="bcard-compact__media">
          <img src={imgSrc(brand.heroImage)} srcSet={imgSrcSet(brand.heroImage)} sizes="(max-width: 680px) 92vw, (max-width: 1020px) 46vw, 30vw" alt="" loading="lazy" decoding="async" />
        </span>
        <span className="bcard-compact__body">
          <span className="eyebrow">
            {brand.founded} · {brand.country}
          </span>
          <span className="bcard-compact__name">{brand.name}</span>
          <OutcomeTag brand={brand} />
        </span>
        <Icon name="arrowRight" size={20} className="bcard-compact__arrow" />
      </Link>
    );
  }

  return (
    <article className="bcard-simple">
      <Link to={`/brand/${brand.slug}`} className="bcard-simple__media" aria-hidden="true" tabIndex={-1}>
        <img src={imgSrc(brand.heroImage)} srcSet={imgSrcSet(brand.heroImage)} sizes="(max-width: 680px) 92vw, (max-width: 1020px) 46vw, 30vw" alt="" loading="lazy" decoding="async" />
      </Link>
      <div className="bcard-simple__body">
        <div className="bcard-simple__meta">
          <OutcomeTag brand={brand} />
          <span className="bcard-simple__year">{foundedYear(brand.foundedLabel, String(brand.founded))}</span>
        </div>
        <h3 className="bcard-simple__name">
          <Link to={`/brand/${brand.slug}`} className="stretched">
            {brand.name}
          </Link>
        </h3>
        <p className="bcard-simple__line">{brand.tagline}</p>
      </div>
    </article>
  );
}
