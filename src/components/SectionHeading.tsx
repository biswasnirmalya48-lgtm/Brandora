import { Link } from 'react-router-dom';
import { AnimatedHeading } from './Reveal';
import { Icon } from './Icon';

export function SectionHeading({
  chapter,
  eyebrow,
  title,
  lede,
  tone = 'paper',
  align = 'left',
  action,
}: {
  chapter?: string;
  eyebrow?: string;
  title: string;
  lede?: string;
  tone?: 'paper' | 'dark' | 'sand';
  align?: 'left' | 'center';
  action?: { label: string; to: string };
}) {
  const meta = [chapter ? `Chapter ${chapter}` : '', eyebrow ?? ''].filter(Boolean).join(' · ');
  return (
    <header className={`sec-head sec-head--${tone} sec-head--${align}`}>
      {meta && (
        <p className="eyebrow sec-head__eyebrow">
          <span className="sec-head__ornament" aria-hidden="true" />
          {meta}
        </p>
      )}
      <div className="sec-head__row">
        <AnimatedHeading as="h2" text={title} className="sec-head__title" />
        {action && (
          <Link to={action.to} className="text-link sec-head__action">
            {action.label} <Icon name="arrowRight" size={17} />
          </Link>
        )}
      </div>
      {lede && <p className="sec-head__lede">{lede}</p>}
    </header>
  );
}
