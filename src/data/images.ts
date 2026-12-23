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

export function imgSrc(id: string): string {
  return data[id]?.file ?? '';
}
