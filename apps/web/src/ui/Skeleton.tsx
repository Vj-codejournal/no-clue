import type { CSSProperties } from 'react';
import styles from './Skeleton.module.css';

/** Holds the place of something still loading, at its final size. */
export function Skeleton({ height, label }: { height: string; label?: string }) {
  return (
    <div className={styles['skeleton']} style={{ '--height': height } as CSSProperties} {...(label ? { role: 'status', 'aria-label': label } : { 'aria-hidden': true })} />
  );
}
