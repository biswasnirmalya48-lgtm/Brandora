export type EventCategory =
  | 'products'
  | 'leadership'
  | 'business'
  | 'finance'
  | 'innovation'
  | 'expansion'
  | 'failures';

export const EVENT_CATEGORIES: EventCategory[] = [
  'products',
  'leadership',
  'business',
  'finance',
  'innovation',
  'expansion',
  'failures',
];

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  products: 'Products',
  leadership: 'Leadership',
  business: 'Business decisions',
  finance: 'Financial events',
  innovation: 'Innovation',
  expansion: 'Expansion',
  failures: 'Failures',
};

export interface SourceRef {
  label: string;
  url: string;
}

export interface TimelineEvent {
  id: string;
  year: number;
  yearLabel?: string;
  title: string;
  text: string;
  category: EventCategory;
  /** 1 = notable, 2 = important, 3 = key moment */
  importance: 1 | 2 | 3;
  image?: string;
  source: SourceRef;
  chapterId?: string;
  /** Filled in when events are gathered from all brands */
  brandSlug?: string;
  brandName?: string;
}

export interface Chapter {
  id: string;
  number: string;
  title: string;
  body: string[];
  /** One or two plain sentences shown when "Easy-read summaries" is on */
  simple?: string;
  quote?: string;
  quoteBy?: string;
  image?: string;
}

export interface BrandFact {
  label: string;
  value: string;
}

export type BrandStatus = 'enduring' | 'fallen';

export interface Brand {
  slug: string;
  name: string;
  monogram: string;
  tagline: string;
  founded: number;
  foundedLabel: string;
  country: string;
  city: string;
  founders: string[];
  founderSlugs: string[];
  industries: string[];
  status: BrandStatus;
  outcomeLabel: string;
  /** Used for the monogram seal; kept muted and ink-like */
  accent: string;
  heroImage: string;
  summary: string;
  intro: string[];
  facts: BrandFact[];
  chapters: Chapter[];
  timeline: TimelineEvent[];
  gallery: string[];
  lessons: string[];
  legacy: string;
  whatIf: string;
  readingMinutes: number;
  sources: SourceRef[];
  related: string[];
  storySlug?: string;
  riseStat?: { value: string; label: string };
  fallStat?: { value: string; label: string };
}

export interface FounderLesson {
  title: string;
  text: string;
}

export interface Founder {
  slug: string;
  name: string;
  born?: string;
  died?: string;
  country: string;
  role: string;
  brandSlugs: string[];
  image?: string;
  quote?: string;
  summary: string;
  intro: string[];
  timeline: TimelineEvent[];
  lessons: FounderLesson[];
  sources: SourceRef[];
  readingMinutes: number;
}

export type StoryBlock =
  | { type: 'p'; text: string }
  | { type: 'h'; text: string }
  | { type: 'quote'; text: string; by?: string }
  | { type: 'list'; items: string[] }
  | { type: 'note'; title: string; text: string };

export interface Story {
  slug: string;
  title: string;
  kicker: string;
  brandSlug: string;
  era: string;
  image: string;
  standfirst: string;
  readingMinutes: number;
  body: StoryBlock[];
  takeaways: FounderLesson[];
  sources: SourceRef[];
  related: string[];
}

export interface ArchiveObject {
  id: string;
  name: string;
  year: string;
  brandSlug: string;
  image: string;
  label: string;
  text: string;
}

export interface LessonCard {
  id: string;
  number: string;
  title: string;
  text: string;
  brandSlug: string;
  brandName: string;
}
