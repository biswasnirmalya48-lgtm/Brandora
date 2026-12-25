import { describe, expect, it } from 'vitest';
import { brandBySlug } from '../../src/data/index.js';
import {
  brandMatchesQuery,
  filterBrands,
  normalizeText,
  searchArchive,
  storyForBrand,
} from '../../src/lib/archive.js';

describe('archive search', () => {
  it('normalizes case, accents and spacing', () => {
    expect(normalizeText('  Café  AU  LAIT ')).toBe('cafe au lait');
    expect(normalizeText('Ford’s $5 day')).toBe("ford's $5 day");
  });

  it('returns no results for empty or one-letter queries', () => {
    expect(searchArchive('')).toEqual([]);
    expect(searchArchive('a')).toEqual([]);
    expect(searchArchive('   ')).toEqual([]);
  });

  it('finds a brand by name and returns a safe path', () => {
    const results = searchArchive('Apple');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].type).toBe('brand');
    expect(results[0].title).toBe('Apple');
    expect(results[0].path.startsWith('/')).toBe(true);
  });

  it('finds a founder and a story', () => {
    const jobs = searchArchive('Steve Jobs');
    expect(jobs.some((r) => r.type === 'founder' && r.title === 'Steve Jobs')).toBe(true);
    const story = searchArchive('five-dollar day');
    expect(story.some((r) => r.type === 'story')).toBe(true);
  });

  it('respects the result limit', () => {
    const results = searchArchive('the', 3);
    expect(results.length).toBeLessThanOrEqual(3);
  });

  it('returns an empty list for an unknown term', () => {
    expect(searchArchive('zzzzunknown')).toEqual([]);
  });
});

describe('brand filters', () => {
  it('matches a brand on its summary words', () => {
    const apple = brandBySlug('apple');
    expect(apple).toBeDefined();
    expect(brandMatchesQuery(apple!, 'apple')).toBe(true);
    expect(brandMatchesQuery(apple!, 'zzzzunknown')).toBe(false);
  });

  it('filters by country, industry and status', () => {
    const japan = filterBrands({ country: 'Japan' });
    expect(japan.length).toBeGreaterThan(0);
    expect(japan.every((b) => b.country === 'Japan')).toBe(true);

    const fallen = filterBrands({ status: 'fallen' });
    expect(fallen.some((b) => b.slug === 'blockbuster')).toBe(true);
    expect(fallen.every((b) => b.status === 'fallen')).toBe(true);
  });

  it('sorts by founding year', () => {
    const oldest = filterBrands({ sort: 'oldest' });
    const newest = filterBrands({ sort: 'newest' });
    expect(oldest[0].founded).toBeLessThanOrEqual(oldest[oldest.length - 1].founded);
    expect(newest[0].founded).toBeGreaterThanOrEqual(newest[newest.length - 1].founded);
  });

  it('returns an empty list when no brand matches', () => {
    expect(filterBrands({ q: 'zzzzunknown' })).toEqual([]);
  });

  it('links a brand to its case study when one exists', () => {
    const apple = brandBySlug('apple')!;
    const story = storyForBrand(apple);
    if (apple.storySlug) expect(story?.slug).toBe(apple.storySlug);
    else expect(story).toBeUndefined();
  });
});
