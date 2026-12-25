import { useRef, useState, type AnimationEvent } from 'react';
import { onScreen } from '../art/onScreen.ts';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import { s } from '../strings.ts';
import { Button } from '../ui/index.ts';
import styles from './Crossing.module.css';
import { honk } from './honk.ts';

/**
 * Between the opening and the map: a level crossing. The gate lifts, the auto
 * drives through and the gate drops, once on its own and again on every press.
 */
export function Crossing() {
  const [going, setGoing] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const auto = useRef<HTMLDivElement>(null);

  const open = () => {
    honk();
    if (going) return;
    // CSS owns the movement. This only plays it from the start again.
    const arm = picture.current?.querySelector('[data-layer="arm"]');
    for (const part of [arm, auto.current]) {
      for (const animation of part?.getAnimations() ?? []) {
        animation.currentTime = 0;
        animation.play();
      }
    }
  };
  /** The auto's wheels and smoke are inside it, and their animations report here too. */
  const ofTheDrive = (now: boolean) => (event: AnimationEvent) => {
    if (event.target === event.currentTarget) setGoing(now);
  };

  return (
    <div className={styles['crossing']} ref={onScreen}>
      <div ref={picture} aria-hidden="true">
        <Strip name="dividers/jelly-drip-lime" motion="melt" className={styles['drip']} />
        <Strip name="dividers/skyline-purple" className={styles['skyline']} />
        <Scene name="gate" className={styles['gate']} without={['hub']} />
        <div ref={auto} className={styles['drive']} onAnimationStart={ofTheDrive(true)} onAnimationEnd={ofTheDrive(false)}>
          <Scene name="auto-small" className={styles['auto']} />
        </div>
        <Strip name="dividers/tile-road" className={styles['road']} />
      </div>
      <div className={styles['words']}>
        <p>{going ? s.gate.open : s.gate.shut}</p>
        <Button size="lg" className={styles['press']} onClick={open}>
          {s.gate.press}
        </Button>
      </div>
    </div>
  );
}
