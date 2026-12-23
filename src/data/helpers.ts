import type { SourceRef } from './types.js';

/** Wikipedia source reference. */
export const wiki = (label: string, page: string): SourceRef => ({
  label: `Wikipedia — ${label}`,
  url: `https://en.wikipedia.org/wiki/${page}`,
});

/** Britannica source reference. */
export const brit = (label: string, path: string): SourceRef => ({
  label: `Britannica — ${label}`,
  url: `https://www.britannica.com/topic/${path}`,
});

/** Any other web source. */
export const web = (label: string, url: string): SourceRef => ({ label, url });
