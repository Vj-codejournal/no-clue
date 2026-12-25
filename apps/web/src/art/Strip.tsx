import type { CSSProperties } from 'react';
import { cx } from '../ui/index.ts';
import { onScreen } from './onScreen.ts';
import { sceneFile } from './Scene.tsx';
import scenes from './scenes.json';
import styles from './Strip.module.css';

type StripName = Extract<keyof typeof scenes, `dividers/${string}`>;

interface StripProps {
  name: StripName;
  /** melt: drips stretch as they come up the screen. roll: moves sideways for ever. sway: hangs and swings. */
  motion?: 'melt' | 'roll' | 'roll-back' | 'sway';
  className?: string | undefined;
}

/** A picture that repeats sideways to any width. Most are drawn 800 units wide, and all at the same scale. */
export function Strip({ name, motion, className }: StripProps) {
  const { width, height, layers } = scenes[name];
  const layer = layers[0];
  if (!layer) return null;
  return (
    <div
      ref={onScreen}
      data-seen-at="edge"
      aria-hidden="true"
      className={cx(styles['strip'], motion && styles[motion], className)}
      style={{ '--span': width / 800, '--shape': (height * layer.h) / 100 / width } as CSSProperties}
    >
      <div className={styles['tiles']} style={{ backgroundImage: `url("${sceneFile(layer.src)}")` }} />
    </div>
  );
}
