import { Link } from 'react-router-dom';
import type { Story } from '../data/types';
import { getImage, imgSrc } from '../data/images';
import { Icon } from './Icon';

export function StoryCard({ story, variant = 'feature' }: { story: Story; variant?: 'feature' | 'row' | 'stack' }) {
  const image = getImage(story.image);
  return (
    <article className={`story-card story-card--${variant}`}>
      <div className="story-card__media">
        <img src={imgSrc(story.image)} alt={image?.alt ?? ''} loading="lazy" decoding="async" />
      </div>
      <div className="story-card__body">
        <p className="eyebrow">{story.kicker}</p>
        <h3 className="story-card__title">
          <Link to={`/stories/${story.slug}`} className="story-card__link stretched">
            {story.title}
          </Link>
        </h3>
        <p className="story-card__standfirst">{story.standfirst}</p>
        <p className="story-card__meta">
          <Icon name="clock" size={15} />
          <span>{story.readingMinutes} min read</span>
          <span aria-hidden="true">·</span>
          <span>{story.era}</span>
        </p>
        <span className="story-card__cta" aria-hidden="true">
          Read the case study <Icon name="arrowRight" size={16} />
        </span>
      </div>
    </article>
  );
}
