import { onScreen } from '../art/onScreen.ts';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import styles from './Crossing.module.css';

/** Between the opening and the map: a level crossing opens and the auto drives through. */
export function Crossing() {
  return (
    <div className={styles['crossing']} ref={onScreen} aria-hidden="true">
      <Strip name="dividers/jelly-drip-lime" motion="melt" className={styles['drip']} />
      <Strip name="dividers/skyline-purple" className={styles['skyline']} />
      <Scene name="gate" className={styles['gate']} without={['hub']} />
      <div className={styles['drive']}>
        <Scene name="auto-small" className={styles['auto']} />
      </div>
      <Strip name="dividers/tile-road" className={styles['road']} />
    </div>
  );
}
