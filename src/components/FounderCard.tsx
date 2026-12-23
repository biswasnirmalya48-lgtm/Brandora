import { Link } from 'react-router-dom';
import type { Founder } from '../data/types';
import { brandBySlug } from '../data';
import { imgSrc, imgSrcSet } from '../data/images';

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
}

function lifeSpan(founder: Founder): string {
  const born = founder.born?.split(',')[0];
  const died = founder.died?.split(',')[0];
  if (born && died) return `${born} – ${died}`;
  if (born) return `Born ${born}`;
  return '';
}

export function FounderCard({ founder, tone = 'light' }: { founder: Founder; tone?: 'light' | 'dark' }) {
  const brand = brandBySlug(founder.brandSlugs[0]);
  const span = lifeSpan(founder);
  return (
    <article className={`fcard fcard--${tone}`}>
      <div className="fcard__frame">
        {founder.image ? (
          <img src={imgSrc(founder.image)} srcSet={imgSrcSet(founder.image)} sizes="(max-width: 680px) 45vw, (max-width: 1080px) 30vw, 23vw" alt={`Portrait of ${founder.name}`} loading="lazy" decoding="async" />
        ) : (
          <span className="fcard__placeholder" aria-hidden="true">
            {initials(founder.name)}
          </span>
        )}
      </div>
      <h3 className="fcard__name">
        <Link to={`/founder/${founder.slug}`} className="fcard__link stretched">
          {founder.name}
        </Link>
      </h3>
      <p className="fcard__role">{founder.role}</p>
      <p className="fcard__meta">
        {span && <span>{span}</span>}
        {brand && <span className="fcard__brand">{brand.name}</span>}
      </p>
    </article>
  );
}
