import type { Founder } from '../types.js';
import { foundersA } from './a.js';
import { foundersB } from './b.js';
import { foundersC } from './c.js';

export const FOUNDERS: Founder[] = [...foundersA, ...foundersB, ...foundersC];

export function founderBySlug(slug: string): Founder | undefined {
  return FOUNDERS.find((f) => f.slug === slug);
}
