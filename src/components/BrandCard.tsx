import { Link } from 'react-router-dom';
import type { Brand } from '../data/types';
import { STATUS_LABELS } from '../data';
import { imgSrc } from '../data/images';
import { Icon } from './Icon';
import { Roundel } from './Ornament';

export function OutcomeTag({ brand }: { brand: Brand }) {
  return (
    <span className={`outcome-tag outcome-tag--${brand.status}`}>
      <span className="outcome-tag__dot" aria-hidden="true" />
      {STATUS_LABELS[brand.status]}
    </span>
  );
}

function shortFounded(label: string): string {
  return label.replace(/\s*\(.*$/, '');
}

export function BrandCard({
  brand,
  variant = 'index',
}: {
  brand: Brand;
  variant?: 'index' | 'dark' | 'compact' | 'feature';
}) {
  const stat = brand.riseStat ?? brand.fallStat;

  if (variant === 'compact') {
    return (
      <Link to={`/brand/${brand.slug}`} className="bcard-compact">
        <span className="bcard-compact__media">
          <img src={imgSrc(brand.heroImage)} alt="" loading="lazy" decoding="async" />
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

  if (variant === 'dark') {
    return (
      <article className="bcard bcard--dark">
        <div className="bcard__media">
          <img src={imgSrc(brand.heroImage)} alt="" loading="lazy" decoding="async" />
        </div>
        <div className="bcard__body">
          <p className="eyebrow">
            Founded {brand.founded} · {brand.country}
          </p>
          <h3 className="bcard__name">
            <Link to={`/brand/${brand.slug}`} className="bcard__link stretched">
              {brand.name}
            </Link>
          </h3>
          <p className="bcard__text">{brand.tagline}</p>
          {stat && (
            <p className="bcard__stat">
              <span className="bcard__stat-value">{stat.value}</span>
              <span className="bcard__stat-label">{stat.label}</span>
            </p>
          )}
          <span className="bcard__cta" aria-hidden="true">
            Open the story <Icon name="arrowRight" size={17} />
          </span>
        </div>
      </article>
    );
  }

  return (
    <article className={`bcard ${variant === 'feature' ? 'bcard--feature' : 'bcard--index'}`}>
      {variant === 'feature' && (
        <div className="bcard__media">
          <img src={imgSrc(brand.heroImage)} alt="" loading="lazy" decoding="async" />
        </div>
      )}
      <div className="bcard__top">
        <Roundel monogram={brand.monogram} size="md" tone="paper" />
        <OutcomeTag brand={brand} />
      </div>
      <p className="bcard__dates">
        {shortFounded(brand.foundedLabel)} · {brand.country}
      </p>
      <h3 className="bcard__name">
        <Link to={`/brand/${brand.slug}`} className="bcard__link stretched">
          {brand.name}
        </Link>
      </h3>
      <p className="bcard__text">{brand.summary}</p>
      <div className="bcard__foot">
        <span className="bcard__industries">{brand.industries.join(' · ')}</span>
        <span className="bcard__cta" aria-hidden="true">
          Read the story <Icon name="arrowRight" size={17} />
        </span>
      </div>
    </article>
  );
}
