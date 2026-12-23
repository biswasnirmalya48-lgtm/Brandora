import { BRANDS, FOUNDERS, STORIES, OBJECTS, brandBySlug } from '../data/index.js';
import type { Brand, BrandStatus, Story } from '../data/types.js';

export interface SearchResult {
  type: 'brand' | 'founder' | 'story' | 'event' | 'object';
  typeLabel: string;
  title: string;
  subtitle: string;
  path: string;
  image?: string;
  score: number;
}

const TYPE_ORDER: Record<SearchResult['type'], number> = {
  brand: 0,
  founder: 1,
  story: 2,
  event: 3,
  object: 4,
};

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreField(text: string, query: string, weight: number): number {
  const t = normalizeText(text);
  if (!t) return 0;
  if (t === query) return 12 * weight;
  if (t.startsWith(query)) return 8 * weight;
  if (t.includes(query)) return 5 * weight;
  const words = query.split(' ').filter((w) => w.length > 2);
  if (!words.length) return 0;
  const hits = words.filter((w) => t.includes(w)).length;
  return hits ? (hits / words.length) * 2.2 * weight : 0;
}

function best(fields: Array<[string, number]>, query: string): number {
  return fields.reduce((max, [text, weight]) => Math.max(max, scoreField(text, query, weight)), 0);
}

export function searchArchive(query: string, limit = 14): SearchResult[] {
  const q = normalizeText(query);
  if (q.length < 2) return [];
  const results: SearchResult[] = [];

  for (const b of BRANDS) {
    const score = best(
      [
        [b.name, 4],
        [b.slug, 4],
        [b.founders.join(' '), 2.2],
        [b.tagline, 1.4],
        [b.summary, 1.3],
        [b.industries.join(' '), 1.2],
        [b.country, 1.2],
        [`${b.founded}`, 1],
      ],
      q,
    );
    if (score > 0) {
      results.push({
        type: 'brand',
        typeLabel: 'Brand journey',
        title: b.name,
        subtitle: `${b.foundedLabel.replace(/\s*\(.*$/, '')} · ${b.country}`,
        path: `/brand/${b.slug}`,
        image: b.heroImage,
        score: score + 1.5,
      });
    }
  }

  for (const f of FOUNDERS) {
    const brandNames = f.brandSlugs.map((s) => brandBySlug(s)?.name ?? '').join(' ');
    const score = best(
      [
        [f.name, 4],
        [f.role, 1.8],
        [f.summary, 1.2],
        [brandNames, 1.2],
      ],
      q,
    );
    if (score > 0) {
      results.push({
        type: 'founder',
        typeLabel: 'Founder',
        title: f.name,
        subtitle: `${f.role}`,
        path: `/founder/${f.slug}`,
        image: f.image,
        score: score + 1.2,
      });
    }
  }

  for (const s of STORIES) {
    const score = best(
      [
        [s.title, 3.4],
        [s.kicker, 2],
        [s.standfirst, 1.3],
        [s.era, 1],
      ],
      q,
    );
    if (score > 0) {
      results.push({
        type: 'story',
        typeLabel: 'Case study',
        title: s.title,
        subtitle: `${s.kicker} · ${s.era}`,
        path: `/stories/${s.slug}`,
        image: s.image,
        score: score + 1,
      });
    }
  }

  for (const e of BRANDS.flatMap((b) => b.timeline.map((ev) => ({ ...ev, brandSlug: b.slug, brandName: b.name })))) {
    const score = best(
      [
        [e.title, 3],
        [e.text, 1],
        [`${e.year} ${e.yearLabel ?? ''}`, 1.4],
        [e.brandName, 1],
      ],
      q,
    );
    if (score > 2.2) {
      results.push({
        type: 'event',
        typeLabel: 'Timeline moment',
        title: `${e.year} — ${e.title}`,
        subtitle: e.brandName,
        path: `/brand/${e.brandSlug}#${e.id}`,
        image: e.image,
        score: score + 0.4,
      });
    }
  }

  for (const o of OBJECTS) {
    const score = best(
      [
        [o.name, 3.4],
        [o.label, 1.6],
        [o.text, 1],
        [o.year, 1],
      ],
      q,
    );
    if (score > 1.6) {
      results.push({
        type: 'object',
        typeLabel: 'Object',
        title: o.name,
        subtitle: `${o.year} · ${o.label}`,
        path: `/objects#${o.id}`,
        image: o.image,
        score: score + 0.2,
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score || TYPE_ORDER[a.type] - TYPE_ORDER[b.type])
    .slice(0, limit);
}

export interface BrandFilter {
  q?: string;
  industry?: string;
  country?: string;
  status?: BrandStatus | '';
  sort?: 'oldest' | 'newest' | 'az';
}

export function brandMatchesQuery(brand: Brand, query: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const haystack = normalizeText(
    [brand.name, brand.country, brand.city, brand.industries.join(' '), brand.founders.join(' '), brand.summary, brand.tagline, brand.lessons.join(' ')].join(' '),
  );
  return q.split(' ').every((word) => haystack.includes(word));
}

export function filterBrands({ q = '', industry = '', country = '', status = '', sort = 'oldest' }: BrandFilter): Brand[] {
  const list = BRANDS.filter((b) => {
    if (industry && !b.industries.includes(industry)) return false;
    if (country && b.country !== country) return false;
    if (status && b.status !== status) return false;
    if (q && !brandMatchesQuery(b, q)) return false;
    return true;
  });
  return [...list].sort((a, b) => {
    if (sort === 'newest') return b.founded - a.founded;
    if (sort === 'az') return a.name.localeCompare(b.name);
    return a.founded - b.founded;
  });
}

export function storyForBrand(brand: Brand): Story | undefined {
  return brand.storySlug ? STORIES.find((s) => s.slug === brand.storySlug) : undefined;
}
