import type { CSSProperties } from 'react';
import { cx } from '../ui/index.ts';
import { nearby, onScreen } from './onScreen.ts';
import { sceneFile } from './Scene.tsx';
import scenes from './scenes.json';
import styles from './Strip.module.css';

type StripName = Extract<keyof typeof scenes, `dividers/${string}`>;

interface StripProps {
  name: StripName;
  /** melt: drips stretch as they come up the screen. roll: moves sideways for ever. sway: hangs and swings. */
  motion?: 'melt' | 'roll' | 'roll-back' | 'sway';
  className?: string | undefined;
  /** Load at once instead of when it comes near. For the first screen only. */
  eager?: boolean;
}

const arriving = (element: HTMLElement | null) => {
  const leave = [onScreen(element), nearby(element)];
  return () => leave.forEach((stop) => stop?.());
};

/** A picture that repeats sideways to any width. Most are drawn 800 units wide, and all at the same scale. */
export function Strip({ name, motion, className, eager = false }: StripProps) {
  const { width, height, layers } = scenes[name];
  const layer = layers[0];
  if (!layer) return null;
  return (
    <div
      ref={eager ? onScreen : arriving}
      data-near={eager ? '' : undefined}
      data-seen-at="edge"
      aria-hidden="true"
      className={cx(styles['strip'], motion && styles[motion], className)}
      style={{ '--span': width / 800, '--shape': (height * layer.h) / 100 / width, '--picture': `url("${sceneFile(layer.src)}")` } as CSSProperties}
    >
      <div className={styles['tiles']} />
    </div>
  );
}
