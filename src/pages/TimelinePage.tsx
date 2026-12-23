import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ALL_EVENTS, ARCHIVE_STATS } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading } from '../components/Reveal';
import { Timeline } from '../components/Timeline';
import { Icon } from '../components/Icon';

const PERIODS = [
  { id: 'all', label: 'All years', from: -Infinity, to: Infinity },
  { id: 'pre1900', label: 'Before 1900', from: -Infinity, to: 1899 },
  { id: '1900s', label: '1900–1949', from: 1900, to: 1949 },
  { id: '1950s', label: '1950–1979', from: 1950, to: 1979 },
  { id: '1980s', label: '1980–1999', from: 1980, to: 1999 },
  { id: '2000s', label: '2000–today', from: 2000, to: 3000 },
] as const;

const PAGE_SIZE = 24;

export function TimelinePage() {
  const [periodId, setPeriodId] = useState<string>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const period = PERIODS.find((p) => p.id === periodId) ?? PERIODS[0];

  const events = useMemo(() => ALL_EVENTS.filter((event) => event.year >= period.from && event.year <= period.to), [period]);

  const choosePeriod = (id: string) => {
    setPeriodId(id);
    setLimit(PAGE_SIZE);
  };

  const shown = Math.min(limit, events.length);

  return (
    <Page className="timeline-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Innovations through the ages</p>
          <AnimatedHeading as="h1" text="A timeline of business history" className="page-hero__title" />
          <p className="page-hero__lede">
            {ARCHIVE_STATS.events} moments from nine brand journeys, gathered in one place: from a pharmacist’s syrup in 1886 to the
            smartphone and the hybrid car. Choose a period, filter by type of event, and click any year to open its picture and source.
          </p>
        </div>
      </header>

      <section className="section section--paper timeline-page__body" aria-label="Global timeline">
        <div className="container">
          <div className="period-picker" role="group" aria-label="Choose a period">
            <span className="filter-group__label">Period</span>
            <div className="chip-row">
              {PERIODS.map((item) => {
                const count = ALL_EVENTS.filter((e) => e.year >= item.from && e.year <= item.to).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip ${periodId === item.id ? 'is-active' : ''}`}
                    aria-pressed={periodId === item.id}
                    onClick={() => choosePeriod(item.id)}
                  >
                    {item.label} <span className="chip__count">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Timeline events={events} showFilters showBrand jump="decades" limit={limit} />

          {events.length > 0 && (
            <div className="timeline-page__more">
              <p className="timeline-page__count" role="status" aria-live="polite">
                Showing {shown} of {events.length} moments in this period
              </p>
              {limit < events.length && (
                <button type="button" className="btn btn--primary" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
                  Show {Math.min(PAGE_SIZE, events.length - limit)} more moments <Icon name="chevronDown" size={18} />
                </button>
              )}
              {limit >= events.length && events.length > PAGE_SIZE && (
                <button type="button" className="btn btn--ghost" onClick={() => setLimit(PAGE_SIZE)}>
                  <Icon name="arrowUp" size={18} /> Back to the first {PAGE_SIZE}
                </button>
              )}
            </div>
          )}

          <div className="timeline-page__links">
            <Link to="/stories" className="explore-more__card">
              <span className="explore-more__index">01</span>
              <span className="explore-more__name">Read a case study</span>
              <span className="explore-more__text">Go deeper into one turning point, with context and lessons.</span>
              <span className="text-link">
                All case studies <Icon name="arrowRight" size={16} />
              </span>
            </Link>
            <Link to="/researcher" className="explore-more__card">
              <span className="explore-more__index">02</span>
              <span className="explore-more__name">Ask the Researcher</span>
              <span className="explore-more__text">Ask a question about any company, founder or decision in the archive.</span>
              <span className="text-link">
                Open the research desk <Icon name="arrowRight" size={16} />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
