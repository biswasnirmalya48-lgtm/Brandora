import type { ReactNode } from 'react';
import { withBrandMark } from './Brandmark';

/**
 * A plain wrapper. Content is always visible: it no longer waits for a scroll
 * event, because that could leave whole sections hidden after a page change.
 */
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  once?: boolean;
}) {
  return <div className={className}>{children}</div>;
}

/**
 * A heading that is always visible. Keep the same name and props so every page
 * can use it without changes.
 */
export function AnimatedHeading({
  text,
  className,
  as = 'h2',
}: {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  delay?: number;
}) {
  const Tag = as;
  return <Tag className={className}>{withBrandMark(text)}</Tag>;
}
