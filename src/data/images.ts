import manifest from './images.json' with { type: 'json' };

export type ImageKind = 'photograph' | 'portrait' | 'object' | 'advertisement' | 'building' | 'document';

export interface ArchiveImageMeta {
  id: string;
  file: string;
  width: number;
  height: number;
  /** The original file name on Wikimedia Commons */
  title: string;
  caption: string;
  dateLabel: string;
  kind: ImageKind;
  alt: string;
  creator: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  sourceName: string;
}

const data = manifest as Record<string, ArchiveImageMeta>;

export const IMAGES = data;
export const IMAGE_LIST: ArchiveImageMeta[] = Object.values(data);

export const KIND_LABELS: Record<ImageKind, string> = {
  photograph: 'Photographs',
  portrait: 'Portraits',
  object: 'Objects',
  advertisement: 'Advertisements',
  building: 'Places',
  document: 'Documents',
};

export function getImage(id: string | undefined): ArchiveImageMeta | undefined {
  return id ? data[id] : undefined;
}

const DERIVED_WIDTHS = [480, 960, 1600];

function baseName(file: string): string {
  return file.slice(file.lastIndexOf('/') + 1);
}

function variant(file: string, width: number): string {
  return `/images/w${width}/${baseName(file)}`;
}

function availableWidths(meta: ArchiveImageMeta): number[] {
  return DERIVED_WIDTHS.filter((width) => width <= meta.width);
}

/** A resized copy of the image, sized for the place it appears in. */
export function imgSrc(id: string, width = 960): string {
  const meta = data[id];
  if (!meta) return '';
  const widths = availableWidths(meta);
  if (widths.length === 0) return meta.file;
  const best = widths.includes(width) ? width : widths[widths.length - 1];
  return variant(meta.file, best);
}

/** The list of resized copies, so the browser can pick the smallest useful one. */
export function imgSrcSet(id: string): string | undefined {
  const meta = data[id];
  if (!meta) return undefined;
  const widths = availableWidths(meta);
  if (widths.length === 0) return undefined;
  return widths.map((width) => `${variant(meta.file, width)} ${width}w`).join(', ');
}

/** The largest resized copy, for the lightbox. */
export function imgFull(id: string): string {
  const meta = data[id];
  if (!meta) return '';
  const widths = availableWidths(meta);
  return widths.length > 0 ? variant(meta.file, widths[widths.length - 1]) : meta.file;
}
