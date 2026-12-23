import type { Brand, BrandStatus, Chapter, TimelineEvent } from './types.js';
import { apple } from './brands/apple.js';
import { ford } from './brands/ford.js';
import { cocaCola } from './brands/coca-cola.js';
import { kodak } from './brands/kodak.js';
import { nokia } from './brands/nokia.js';
import { toyota } from './brands/toyota.js';
import { sony } from './brands/sony.js';
import { blockbuster } from './brands/blockbuster.js';
import { starbucks } from './brands/starbucks.js';
import { FOUNDERS, founderBySlug } from './founders/index.js';
import { STORIES, storyBySlug } from './stories.js';
import {
  OBJECTS,
  LESSONS,
  INDUSTRY_ORDER,
  INDUSTRY_INFO,
  COUNTRY_ORDER,
  COUNTRY_INFO,
} from './extras.js';

export { FOUNDERS, founderBySlug, STORIES, storyBySlug, OBJECTS, LESSONS, INDUSTRY_INFO, COUNTRY_INFO };
export { IMAGES, IMAGE_LIST, getImage, imgSrc, KIND_LABELS } from './images.js';
export type { ImageKind } from './images.js';
export { EVENT_CATEGORIES, CATEGORY_LABELS } from './types.js';

export const BRANDS: Brand[] = [apple, ford, cocaCola, kodak, nokia, toyota, sony, blockbuster, starbucks];

export const STATUS_LABELS: Record<BrandStatus, string> = {
  enduring: 'Still standing',
  fallen: 'Fallen from the top',
};

export function brandBySlug(slug: string): Brand | undefined {
  return BRANDS.find((b) => b.slug === slug);
}

export function getChapter(brand: Brand, chapterId: string | undefined): Chapter | undefined {
  return chapterId ? brand.chapters.find((c) => c.id === chapterId) : undefined;
}

/** Every timeline event from every brand, in date order, tagged with its brand. */
export const ALL_EVENTS: TimelineEvent[] = BRANDS.flatMap((brand) =>
  brand.timeline.map((event) => ({ ...event, brandSlug: brand.slug, brandName: brand.name })),
).sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

export interface IndustryEntry {
  name: string;
  blurb: string;
  icon: string;
  count: number;
  brands: Brand[];
}

export const INDUSTRIES: IndustryEntry[] = INDUSTRY_ORDER.map((name) => {
  const brands = BRANDS.filter((b) => b.industries.includes(name));
  return { name, blurb: INDUSTRY_INFO[name]?.blurb ?? '', icon: INDUSTRY_INFO[name]?.icon ?? 'book', count: brands.length, brands };
});

export interface CountryEntry {
  name: string;
  blurb: string;
  count: number;
  brands: Brand[];
}

export const COUNTRIES: CountryEntry[] = COUNTRY_ORDER.map((name) => {
  const brands = BRANDS.filter((b) => b.country === name);
  return { name, blurb: COUNTRY_INFO[name]?.blurb ?? '', count: brands.length, brands };
});

export const RISE_BRANDS: Brand[] = ['apple', 'toyota', 'sony', 'starbucks']
  .map((slug) => brandBySlug(slug))
  .filter((b): b is Brand => Boolean(b));

export const FALL_BRANDS: Brand[] = ['kodak', 'blockbuster', 'nokia']
  .map((slug) => brandBySlug(slug))
  .filter((b): b is Brand => Boolean(b));

/** Key moments from every brand, used for the daily discovery. */
export const KEY_EVENTS: TimelineEvent[] = ALL_EVENTS.filter((e) => e.importance === 3);

export interface ImageUse {
  label: string;
  path: string;
}

/** Where an archive image appears in the collection. */
export function imageUsage(imageId: string): ImageUse[] {
  const uses: ImageUse[] = [];
  for (const brand of BRANDS) {
    const inGallery = brand.gallery.includes(imageId);
    const inChapter = brand.chapters.some((c) => c.image === imageId);
    const inTimeline = brand.timeline.some((e) => e.image === imageId);
    if (inGallery || inChapter || inTimeline) {
      uses.push({ label: brand.name, path: `/brand/${brand.slug}` });
    }
  }
  for (const founder of FOUNDERS) {
    if (founder.image === imageId) uses.push({ label: founder.name, path: `/founder/${founder.slug}` });
  }
  for (const story of STORIES) {
    if (story.image === imageId) uses.push({ label: story.title, path: `/stories/${story.slug}` });
  }
  return uses;
}

export const ARCHIVE_STATS = {
  brands: BRANDS.length,
  events: ALL_EVENTS.length,
  founders: FOUNDERS.length,
  stories: STORIES.length,
  images: 56,
  industries: INDUSTRIES.length,
  countries: COUNTRIES.length,
};
