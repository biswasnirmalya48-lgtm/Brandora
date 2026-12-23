import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import type { EventCategory, TimelineEvent } from '../data/types';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../data/types';
import { ArchiveImage } from './ArchiveImage';
import { Icon } from './Icon';

const EASE = [0.22, 1, 0.36, 1] as const;

interface TimelineProps {
  events: TimelineEvent[];
  showFilters?: boolean;
  showBrand?: boolean;
  brandSlug?: string;
  jump?: 'years' | 'decades' | false;
  limit?: number;
}

/** "12 December 1980" becomes "December 1980" for the small label under the year. */
function yearSubLabel(event: TimelineEvent): string {
  if (!event.yearLabel || event.yearLabel === String(event.year)) return '';
  return event.yearLabel.replace(String(event.year), '').replace(/^[,\s]+/, '').trim();
}

export function Timeline({ events, showFilters = true, showBrand = false, brandSlug, jump = 'years', limit }: TimelineProps) {
  const reduce = useReducedMotion();
  const { hash } = useLocation();
  const [filter, setFilter] = useState<EventCategory | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [jumpValue, setJumpValue] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start 78%', 'end 72%'] });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.4 });

  const visible = useMemo(() => {
    const filtered = events.filter((event) => filter === 'all' || event.category === filter);
    return [...filtered].sort((a, b) => a.year - b.year);
  }, [events, filter]);

  const shown = useMemo(() => (limit ? visible.slice(0, limit) : visible), [visible, limit]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: events.length };
    for (const event of events) counts[event.category] = (counts[event.category] ?? 0) + 1;
    return counts;
  }, [events]);

  const jumpItems = useMemo(() => {
    const values = jump === 'decades' ? shown.map((e) => Math.floor(e.year / 10) * 10) : shown.map((e) => e.year);
    return Array.from(new Set(values)).map((value) => ({
      value,
      label: jump === 'decades' ? `${value}s` : String(value),
    }));
  }, [shown, jump]);

  // A link ending in #event-id opens that moment and scrolls to it.
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ''));
    if (!id || !events.some((event) => event.id === id)) return;
    setFilter('all');
    setOpenId(id);
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [hash, events, reduce]);

  const toggle = (id: string) => {
    setOpenId((current) => (current === id ? null : id));
  };

  const jumpTo = (value: number) => {
    const target = shown.find((event) => (jump === 'decades' ? Math.floor(event.year / 10) * 10 === value : event.year === value));
    if (!target) return;
    setJumpValue(value);
    setOpenId(target.id);
    window.setTimeout(() => {
      document.getElementById(target.id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }, 60);
  };

  return (
    <div className={`timeline ${showFilters ? 'timeline--filters' : ''}`} ref={containerRef}>
      {showFilters && (
        <div className="timeline__controls">
          <div className="chip-row" role="group" aria-label="Filter moments by type">
            <button
              type="button"
              className={`chip ${filter === 'all' ? 'is-active' : ''}`}
              aria-pressed={filter === 'all'}
              onClick={() => {
                setFilter('all');
                setJumpValue(null);
              }}
            >
              All moments <span className="chip__count">{events.length}</span>
            </button>
            {EVENT_CATEGORIES.map((category) => {
              const count = categoryCounts[category] ?? 0;
              return (
                <button
                  key={category}
                  type="button"
                  className={`chip chip--cat ${filter === category ? 'is-active' : ''}`}
                  data-cat={category}
                  aria-pressed={filter === category}
                  disabled={count === 0}
                  onClick={() => {
                    setFilter(category);
                    setJumpValue(null);
                  }}
                >
                  <span className="chip__dot" aria-hidden="true" />
                  {CATEGORY_LABELS[category]} <span className="chip__count">{count}</span>
                </button>
              );
            })}
          </div>
          <p className="timeline__count" role="status" aria-live="polite">
            Showing {shown.length} of {visible.length} {visible.length === 1 ? 'moment' : 'moments'}
            {filter !== 'all' ? ` in ${CATEGORY_LABELS[filter]}` : ''}
          </p>
        </div>
      )}

      {jump && shown.length > 1 && (
        <div className="timeline__jump">
          <span className="timeline__jump-label">{jump === 'decades' ? 'Jump to a decade' : 'Click a year to explore it'}</span>
          <div className="timeline__jump-list">
            {jumpItems.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`year-chip ${jumpValue === item.value ? 'is-active' : ''}`}
                onClick={() => jumpTo(item.value)}
                aria-label={`Jump to ${item.label}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="timeline__empty">
          <p>No moments match this filter yet.</p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setFilter('all');
              setJumpValue(null);
            }}
          >
            Show all moments
          </button>
        </div>
      ) : (
        <div className="timeline__body">
          <div className="timeline__rail" aria-hidden="true">
            <span className="timeline__line" />
            <motion.span className="timeline__progress" style={reduce ? { scaleY: 1 } : { scaleY: smoothProgress }} />
          </div>

          <ol className="timeline__list">
            {shown.map((event, index) => {
              const isOpen = openId === event.id;
              const eventBrandSlug = event.brandSlug ?? brandSlug;
              const chapterHref = event.chapterId && eventBrandSlug ? `/brand/${eventBrandSlug}#chapter-${event.chapterId}` : null;
              const sub = yearSubLabel(event);
              return (
                <motion.li
                  key={event.id}
                  id={event.id}
                  className={`tl-event ${event.importance === 3 ? 'tl-event--key' : ''} ${isOpen ? 'is-open' : ''}`}
                  data-cat={event.category}
                  initial={reduce ? false : { opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.55, delay: Math.min(index, 5) * 0.03, ease: EASE }}
                >
                  <span className="tl-event__marker" aria-hidden="true">
                    <span className="tl-event__diamond" />
                  </span>

                  <div className="tl-event__year">
                    <button
                      type="button"
                      className="tl-year"
                      onClick={() => toggle(event.id)}
                      aria-expanded={isOpen}
                      aria-controls={`${event.id}-detail`}
                      aria-label={`${isOpen ? 'Hide' : 'Show'} details for ${event.year}: ${event.title}`}
                    >
                      <span className="tl-year__num">{event.year}</span>
                      {sub && <span className="tl-year__sub">{sub}</span>}
                    </button>
                  </div>

                  <div className="tl-event__card">
                    <div className="tl-event__top">
                      <span className="cat-tag" data-cat={event.category}>
                        {CATEGORY_LABELS[event.category]}
                      </span>
                      {event.importance === 3 && (
                        <span className="key-tag">
                          <Icon name="sparkle" size={13} /> Key moment
                        </span>
                      )}
                      {showBrand && event.brandSlug && event.brandName && (
                        <Link to={`/brand/${event.brandSlug}`} className="tl-event__brand">
                          {event.brandName}
                        </Link>
                      )}
                    </div>

                    <h3 className="tl-event__title">{event.title}</h3>
                    <p className="tl-event__text">{event.text}</p>

                    <div className="tl-event__actions">
                      <button
                        type="button"
                        className="tl-more"
                        onClick={() => toggle(event.id)}
                        aria-expanded={isOpen}
                        aria-controls={`${event.id}-detail`}
                      >
                        {isOpen ? 'Hide details' : 'Explore this moment'}
                        <Icon name="chevronDown" size={16} className={`tl-more__icon ${isOpen ? 'is-flipped' : ''}`} />
                      </button>
                      <a className="tl-event__source" href={event.source.url} target="_blank" rel="noreferrer noopener">
                        Source <Icon name="external" size={13} />
                      </a>
                    </div>

                    {isOpen && (
                      <motion.div
                        id={`${event.id}-detail`}
                        className="tl-event__detail"
                        initial={reduce ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        transition={{ duration: 0.32, ease: EASE }}
                      >
                        <div className="tl-event__detail-inner">
                          {event.image && (
                            <ArchiveImage id={event.image} variant="frame" ratio="16 / 9" className="tl-event__image" />
                          )}
                          <p className="tl-event__source-line">
                            Source:{' '}
                            <a href={event.source.url} target="_blank" rel="noreferrer noopener">
                              {event.source.label} <Icon name="external" size={13} className="inline-icon" />
                            </a>
                          </p>
                          {chapterHref && (
                            <Link to={chapterHref} className="text-link">
                              Read the full chapter <Icon name="arrowRight" size={16} />
                            </Link>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
