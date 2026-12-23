import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { usePrefs } from '../lib/settings';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The root element of every page. Provides the gentle page entrance and exit,
 * and switches colour tokens when a reading page is in dark reading mode.
 */
export function Page({
  children,
  className = '',
  reading = false,
}: {
  children: ReactNode;
  className?: string;
  reading?: boolean;
}) {
  const reduce = useReducedMotion();
  const { settings } = usePrefs();
  return (
    <motion.main
      id="main"
      tabIndex={-1}
      className={`page ${reading ? 'reading-page' : ''} ${className}`.trim()}
      data-read={reading ? settings.readMode : undefined}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -8, transition: { duration: 0.16, ease: 'easeIn' } }}
      transition={{ duration: 0.36, ease: EASE }}
    >
      {children}
    </motion.main>
  );
}
