import type { Stop } from '@by/shared';
import type { CSSProperties } from 'react';
import { jelly } from '../art/jelly.ts';
import { onScreen } from '../art/onScreen.ts';
import styles from './RouteMap.module.css';

/** The map art's own size. The route is drawn in these units. */
const WIDTH = 396;
const HEIGHT = 530;

/** Names on the left, where the next pin or the sea leaves no room on the right. */
const LEFT = new Set(['jammu', 'amritsar', 'jaipur', 'ahmedabad', 'mumbai', 'goa', 'kochi', 'thiruvananthapuram']);

interface RouteMapProps {
  stops: Stop[];
  /** The stop the auto is drawn at. */
  drawn: number;
  picked: number | null;
  whole: boolean;
  label: string;
}

const at = (stop: Pick<Stop, 'x' | 'y'>) => ({ '--x': `${stop.x}%`, '--y': `${stop.y}%` }) as CSSProperties;

export function RouteMap({ stops, drawn, picked, whole, label }: RouteMapProps) {
  const here = stops[drawn];
  if (!here) return null;
  const next = stops[drawn + 1];
  const target = picked === null ? undefined : stops[picked];
  // Following the auto, the view sits between it and where it goes next.
  const focus = target ?? (next ? { x: (here.x + next.x) / 2, y: (here.y + next.y) / 2 } : here);
  const view = whole ? { x: 50, y: 50 } : focus;

  const points = stops.map((stop) => [(stop.x / 100) * WIDTH, (stop.y / 100) * HEIGHT] as const);
  const path = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - (points[i]?.[0] ?? x), y - (points[i]?.[1] ?? y)));
  const sum = (list: number[]) => list.reduce((total, n) => total + n, 0);
  const travelled = sum(lengths.slice(0, drawn)) / sum(lengths);
  const goesLeft = next ? next.x < here.x : false;

  return (
    <div ref={onScreen} className={styles['frame']} role="img" aria-label={label} data-whole={whole || undefined}>
      <div className={styles['world']} style={{ '--cx': view.x / 100, '--cy': view.y / 100 } as CSSProperties}>
        <img className={styles['land']} src={jelly.map} alt="" width={WIDTH} height={HEIGHT} loading="lazy" decoding="async" />
        <svg className={styles['route']} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <path className={styles['edge']} d={path} />
          <path className={styles['road']} d={path} />
          <path className={styles['done']} d={path} pathLength={1} style={{ strokeDashoffset: 1 - travelled }} />
          <path className={styles['dashes']} d={path} />
        </svg>
        {stops.map((stop, i) => {
          const state = i < drawn ? 'visited' : i === drawn ? 'current' : 'upcoming';
          return (
            <span
              key={stop.id}
              className={styles['place']}
              style={at(stop)}
              data-state={state}
              data-next={i === drawn + 1 || undefined}
              data-picked={i === picked || undefined}
              data-side={LEFT.has(stop.id) ? 'left' : 'right'}
            >
              <span className={styles['pin']}>
                <i />
                <b>{stop.name}</b>
              </span>
            </span>
          );
        })}
        <span className={styles['place']} style={at(here)} data-auto>
          <span className={styles['car']}>
            {/* A new key for every city makes it hop again. */}
            <span key={drawn} className={styles['hop']}>
              <img src={jelly.auto} alt="" width={320} height={326} data-flip={goesLeft || undefined} />
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}
