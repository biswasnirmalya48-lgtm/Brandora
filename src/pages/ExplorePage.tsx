import { useEffect, useMemo, useState, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { BrandStatus } from '../data/types';
import { INDUSTRIES, COUNTRIES, ARCHIVE_STATS } from '../data';
import { filterBrands } from '../lib/archive';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { BrandCard } from '../components/BrandCard';
import { NextLink } from '../components/NextLink';
import { Icon } from '../components/Icon';

const STATUS_OPTIONS: { value: BrandStatus | ''; label: string }[] = [
  { value: '', label: 'All brands' },
  { value: 'enduring', label: 'Still standing' },
  { value: 'fallen', label: 'Fell from the top' },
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
  const [filtersOpen, setFiltersOpen] = useState(false);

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

  const activeFilters = [industry, country, status].filter(Boolean).length;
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
          <p className="eyebrow">Explore</p>
          <AnimatedHeading as="h1" text="Explore the brands" className="page-hero__title" />
          <p className="page-hero__lede">Nine brand journeys. Pick one to read.</p>
        </div>
      </header>

      <section className="section section--paper explore" aria-label="Browse brands">
        <div className="container">
          <div className="explore-controls">
            <div className="explore-search">
              <label htmlFor={searchId} className="sr-only">
                Search brands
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
                  placeholder="Search a brand, founder or year…"
                  autoComplete="off"
                />
                {query && (
                  <button type="button" className="explore-search__clear" onClick={() => setQueryParam('')} aria-label="Clear search">
                    <Icon name="close" size={18} />
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn--ghost explore-controls__btn"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="explore-filters"
            >
              Filters{activeFilters > 0 ? ` (${activeFilters})` : ''} <Icon name="chevronDown" size={18} />
            </button>
            {hasFilters && (
              <button type="button" className="btn btn--ghost explore-controls__btn" onClick={clearAll}>
                Clear
              </button>
            )}
          </div>

          {filtersOpen && (
            <div className="explore-filters" id="explore-filters">
              <FilterRow label="Industry" options={industryOptions} value={industry} onChange={(value) => update('industry', value)} />
              <FilterRow label="Country" options={countryOptions} value={country} onChange={(value) => update('country', value)} />
              <FilterRow
                label="Outcome"
                options={STATUS_OPTIONS as { value: string; label: string }[]}
                value={status}
                onChange={(value) => update('status', value)}
              />
              <div className="explore-filters__foot">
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
              </div>
            </div>
          )}

          <p className="explore-count" role="status" aria-live="polite">
            {results.length === ARCHIVE_STATS.brands
              ? `Showing all ${ARCHIVE_STATS.brands} brands`
              : `Showing ${results.length} of ${ARCHIVE_STATS.brands} brands`}
          </p>

          {results.length > 0 ? (
            <div className="brand-grid brand-grid--three explore-results">
              {results.map((brand, index) => (
                <Reveal key={brand.slug} delay={(index % 3) * 0.05} className="brand-grid__cell">
                  <BrandCard brand={brand} />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <Icon name="search" size={30} />
              </span>
              <h2>No brands match your search</h2>
              <p>Try a different word, or clear the search and filters.</p>
              <button type="button" className="btn btn--primary" onClick={clearAll}>
                Clear search and filters
              </button>
            </div>
          )}
        </div>
      </section>

      <NextLink to="/timeline" label="See the timeline" />
    </Page>
  );
}
