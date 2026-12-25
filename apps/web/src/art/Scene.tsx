import { memo, type CSSProperties } from 'react';
import { cx } from '../ui/index.ts';
import { onScreen } from './onScreen.ts';
import styles from './Scene.module.css';
import scenes from './scenes.json';

export type SceneName = keyof typeof scenes;
export const sceneNames: ReadonlySet<string> = new Set(Object.keys(scenes));
interface Layer {
  id: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The point it turns around, in percent of the layer. */
  px: number;
  py: number;
  motion?: string;
  /** A window [x, y, w, h] in percent of the scene. The layer is cut off outside it. */
  clip?: number[];
}

/** Movements that play once, when the scene is first seen. All others go round for ever. */
const ONCE = new Set(['unroll', 'thump', 'drop-in', 'pop', 'squash', 'rise', 'shutter', 'gate']);
const loops = (scene: SceneName, motion: string | undefined) => motion !== undefined && !ONCE.has(motion) && scene !== 'pot-burst';

const files = import.meta.glob<string>('./scenes/**/*.webp', { eager: true, query: '?url', import: 'default' });
export const sceneFile = (src: string): string => files[`./scenes/${src}`] ?? '';

const place = (x: number, y: number, w: number, h: number) =>
  ({ '--x': `${x}%`, '--y': `${y}%`, '--w': `${w}%`, '--h': `${h}%` }) as CSSProperties;

interface SceneProps {
  name: SceneName;
  /** What the picture shows. Left out, screen readers skip it. */
  label?: string;
  className?: string | undefined;
  /** Load at once instead of when it comes near. For the first screen only. */
  eager?: boolean;
  /** Shows the picture without its movement. */
  still?: boolean;
  /** Layers to leave out. */
  without?: readonly string[];
}

/** An illustration made of layers, each with its own small movement. */
export const Scene = memo(function Scene({ name, label, className, eager = false, still = false, without = [] }: SceneProps) {
  const scene = scenes[name];
  const layers = scene.layers as Layer[];
  return (
    <div
      ref={onScreen}
      className={cx(styles['scene'], className)}
      style={{ '--ratio': `${scene.width} / ${scene.height}` } as CSSProperties}
      data-scene={name}
      data-still={still || undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {layers.map((layer, i) => {
        if (without.includes(layer.id)) return null;
        const picture = (
          <img
            key={layer.id}
            className={cx(styles['layer'], layer.motion && styles[layer.motion])}
            src={sceneFile(layer.src)}
            alt=""
            draggable={false}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'auto'}
            decoding="async"
            data-layer={layer.id}
            data-loop={loops(name, layer.motion) || undefined}
            style={{ ...place(layer.x, layer.y, layer.w, layer.h), '--pivot': `${layer.px}% ${layer.py}%`, '--i': i } as CSSProperties}
          />
        );
        if (!layer.clip) return picture;
        const [x = 0, y = 0, w = 100, h = 100] = layer.clip;
        return (
          <div key={layer.id} className={styles['clip']} style={place(x, y, w, h)}>
            {picture}
          </div>
        );
      })}
    </div>
  );
});
