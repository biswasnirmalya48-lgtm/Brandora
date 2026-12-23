import { useEffect, useMemo, useState, useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { BrandStatus } from '../data/types';
import { INDUSTRIES, COUNTRIES, ARCHIVE_STATS } from '../data';
import { filterBrands } from '../lib/archive';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { BrandCard } from '../components/BrandCard';
import { Icon } from '../components/Icon';

const STATUS_OPTIONS: { value: BrandStatus | ''; label: string }[] = [
  { value: '', label: 'All journeys' },
  { value: 'enduring', label: 'Still standing' },
  { value: 'fallen', label: 'Fallen from the top' },
];

const SORT_OPTIONS = [
  { value: 'oldest', label: 'Oldest first' },
  { value: 'newest', label: 'Newest first' },
  { value: 'az', label: 'A to Z' },
];

type SortValue = 'oldest' | 'newest' | 'az';

function FilterRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="filter-group" role="group" aria-label={label}>
      <span className="filter-group__label">{label}</span>
      <div className="chip-row">
        {options.map((option) => (
          <button
            key={option.value || 'all'}
            type="button"
            className={`chip ${value === option.value ? 'is-active' : ''}`}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const searchId = useId();
  const qParam = params.get('q') ?? '';
  const industry = params.get('industry') ?? '';
  const country = params.get('country') ?? '';
  const rawStatus = params.get('status');
  const status: BrandStatus | '' = rawStatus === 'enduring' || rawStatus === 'fallen' ? rawStatus : '';
  const rawSort = params.get('sort');
  const sort: SortValue = rawSort === 'newest' || rawSort === 'az' ? rawSort : 'oldest';
  const [query, setQuery] = useState(qParam);

  useEffect(() => {
    setQuery(qParam);
  }, [qParam]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const setQueryParam = (value: string) => {
    setQuery(value);
    const next = new URLSearchParams(params);
    if (value.trim()) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  const results = useMemo(
    () => filterBrands({ q: query, industry, country, status, sort }),
    [query, industry, country, status, sort],
  );

  const hasFilters = Boolean(query || industry || country || status || sort !== 'oldest');

  const clearAll = () => {
    setQuery('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const industryOptions = [{ value: '', label: 'All industries' }, ...INDUSTRIES.map((i) => ({ value: i.name, label: `${i.name} (${i.count})` }))];
  const countryOptions = [{ value: '', label: 'All countries' }, ...COUNTRIES.map((c) => ({ value: c.name, label: `${c.name} (${c.count})` }))];

  return (
    <Page className="explore-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Explore the archive</p>
          <AnimatedHeading as="h1" text="The world’s brands, story by story" className="page-hero__title" />
          <p className="page-hero__lede">
            Search {ARCHIVE_STATS.brands} brand journeys by name, industry, country or outcome. Every journey includes chapters, an
            interactive timeline, archive pictures and the lessons it left behind.
          </p>
        </div>
      </header>

      <section className="section section--paper explore" aria-label="Browse brands">
        <div className="container">
          <div className="explore-search">
            <label htmlFor={searchId} className="filter-group__label">
              Search within the archive
            </label>
            <div className="explore-search__field">
              <span className="explore-search__icon" aria-hidden="true">
                <Icon name="search" size={22} />
              </span>
              <input
                id={searchId}
                type="search"
                className="explore-search__input"
                value={query}
                onChange={(event) => setQueryParam(event.target.value)}
                placeholder="Type a brand, founder, country or product…"
                autoComplete="off"
              />
              {query && (
                <button type="button" className="explore-search__clear" onClick={() => setQueryParam('')} aria-label="Clear search">
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
          </div>

          <div className="explore-filters">
            <FilterRow label="Industry" options={industryOptions} value={industry} onChange={(value) => update('industry', value)} />
            <FilterRow label="Country" options={countryOptions} value={country} onChange={(value) => update('country', value)} />
            <FilterRow
              label="Outcome"
              options={STATUS_OPTIONS as { value: string; label: string }[]}
              value={status}
              onChange={(value) => update('status', value)}
            />
            <div className="explore-filters__foot">
              <p className="explore-count" role="status" aria-live="polite">
                Showing <strong>{results.length}</strong> of {ARCHIVE_STATS.brands} brand journeys
              </p>
              <div className="explore-filters__tools">
                <label className="sort-select">
                  <span className="filter-group__label">Sort by</span>
                  <select value={sort} onChange={(event) => update('sort', event.target.value === 'oldest' ? '' : event.target.value)}>
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                {hasFilters && (
                  <button type="button" className="btn btn--ghost btn--small" onClick={clearAll}>
                    <Icon name="close" size={16} /> Clear all filters
                  </button>
                )}
              </div>
            </div>
          </div>

          {results.length > 0 ? (
            <div className="brand-grid brand-grid--three explore-results">
              {results.map((brand, index) => (
                <Reveal key={brand.slug} delay={(index % 3) * 0.05} className="brand-grid__cell">
                  <BrandCard brand={brand} variant="index" />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <Icon name="search" size={30} />
              </span>
              <h2>No journeys match those filters</h2>
              <p>
                Try a different spelling, or remove one of the filters. You can also search for words from a story, such as “assembly
                line” or “late fees”.
              </p>
              <button type="button" className="btn btn--primary" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          )}

          <div className="explore-more">
            <h2 className="explore-more__title">More ways to explore</h2>
            <div className="explore-more__grid">
              <Link to="/founders" className="explore-more__card">
                <span className="explore-more__index">01</span>
                <span className="explore-more__name">Founders</span>
                <span className="explore-more__text">Meet the {ARCHIVE_STATS.founders} people who started the companies in the archive.</span>
                <span className="text-link">
                  Meet the founders <Icon name="arrowRight" size={16} />
                </span>
              </Link>
              <Link to="/stories" className="explore-more__card">
                <span className="explore-more__index">02</span>
                <span className="explore-more__name">Case studies</span>
                <span className="explore-more__text">Deep dives into turning points: the $5 day, the missed $50 million, the camera nobody wanted.</span>
                <span className="text-link">
                  Read the case studies <Icon name="arrowRight" size={16} />
                </span>
              </Link>
              <Link to="/archive" className="explore-more__card">
                <span className="explore-more__index">03</span>
                <span className="explore-more__name">Image archive</span>
                <span className="explore-more__text">Photographs, objects, advertisements and documents, each with its caption and credit.</span>
                <span className="text-link">
                  Visit the image archive <Icon name="arrowRight" size={16} />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}
