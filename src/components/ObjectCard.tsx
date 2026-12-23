import { Link } from 'react-router-dom';
import type { ArchiveObject } from '../data/types';
import { brandBySlug } from '../data';
import { ArchiveImage } from './ArchiveImage';
import { Icon } from './Icon';

export function ObjectCard({ object, number }: { object: ArchiveObject; number?: number }) {
  const brand = brandBySlug(object.brandSlug);
  return (
    <article className="ocard" id={object.id}>
      <ArchiveImage id={object.image} variant="frame" showCaption={false} ratio="4 / 3" className="ocard__image" />
      <div className="ocard__label">
        <span className="ocard__no">{number ? `Object ${String(number).padStart(2, '0')}` : 'Object'}</span>
        <span className="ocard__year">{object.year}</span>
      </div>
      <h3 className="ocard__name">{object.name}</h3>
      <p className="ocard__tagline">{object.label}</p>
      <p className="ocard__text">{object.text}</p>
      {brand && (
        <Link to={`/brand/${brand.slug}`} className="text-link ocard__link">
          See it in the {brand.name} story <Icon name="arrowRight" size={16} />
        </Link>
      )}
    </article>
  );
}
