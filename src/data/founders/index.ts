import type { Founder } from '../types';
import { foundersA } from './a';
import { foundersB } from './b';
import { foundersC } from './c';

export const FOUNDERS: Founder[] = [...foundersA, ...foundersB, ...foundersC];

export function founderBySlug(slug: string): Founder | undefined {
  return FOUNDERS.find((f) => f.slug === slug);
}
