import { motion, useReducedMotion } from 'framer-motion';
import { usePrefs, type BookmarkInput } from '../lib/settings';
import { Icon } from './Icon';

export function BookmarkButton({
  item,
  variant = 'default',
  showLabel = true,
  className = '',
}: {
  item: BookmarkInput;
  variant?: 'default' | 'bar' | 'ghost';
  showLabel?: boolean;
  className?: string;
}) {
  const { isSaved, toggleBookmark } = usePrefs();
  const reduce = useReducedMotion();
  const saved = isSaved(item.id);

  return (
    <button
      type="button"
      className={`bookmark-btn bookmark-btn--${variant} ${saved ? 'is-saved' : ''} ${className}`.trim()}
      aria-pressed={saved}
      aria-label={saved ? `Remove “${item.title}” from saved reading` : `Save “${item.title}” for later`}
      onClick={() => toggleBookmark(item)}
    >
      <motion.span
        className="bookmark-btn__icon"
        key={saved ? 'saved' : 'unsaved'}
        initial={reduce ? false : { scale: saved ? 0.5 : 1, y: saved ? -5 : 0 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 17 }}
      >
        <Icon name="bookmark" size={19} />
      </motion.span>
      {showLabel && <span className="bookmark-btn__label">{saved ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
