import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import styles from './Joins.module.css';

/** Map to pouches: the purple section melts over the pink one. */
export function PurpleDrip() {
  return (
    <div className={styles['drip']} aria-hidden="true">
      <Strip name="dividers/jelly-drip-purple" motion="melt" />
    </div>
  );
}

/** Pouches to dares: two truck bumpers pass each other. */
export function Bumper() {
  return (
    <div className={styles['bumper']} aria-hidden="true">
      <Strip name="dividers/bumper" motion="roll" className={styles['back']} />
      <Strip name="dividers/bumper" motion="roll-back" className={styles['front']} />
    </div>
  );
}

/** Dares to the wall: a marigold garland, with the goat looking over the edge. */
export function WallTop() {
  return (
    <div className={styles['wall']} aria-hidden="true">
      <Scene name="bits/goat" className={styles['goat']} />
      <Strip name="dividers/toran" motion="sway" />
    </div>
  );
}
