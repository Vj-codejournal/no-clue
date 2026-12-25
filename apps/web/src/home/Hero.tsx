import { useState } from 'react';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import { money, s } from '../strings.ts';
import { LinkButton } from '../ui/index.ts';
import styles from './Hero.module.css';
import { honk } from './honk.ts';

export function Hero({ price = 420 }: { price?: number | undefined }) {
  const [honks, setHonks] = useState(0);
  return (
    <section className={styles['hero']} aria-labelledby="hero-title">
      <Strip name="dividers/skyline-sky" eager motion="roll" className={styles['skyline']} />
      <div className={styles['words']}>
        <h1 id="hero-title">{s.hero.title}</h1>
        <p>{s.hero.body}</p>
        <div className={styles['actions']}>
          <LinkButton href="#pouches">
            {s.hero.order(money(price))}
          </LinkButton>
          <LinkButton href="#map" tone="paper">
            {s.hero.map}
          </LinkButton>
        </div>
      </div>
      <div className={styles['auto']}>
        <button
          type="button"
          className={styles['press']}
          aria-label={`${s.hero.scene} ${s.hero.honk}`}
          onClick={() => {
            honk();
            setHonks((n) => n + 1);
          }}
        >
          <Scene name="hero-auto" eager without={['honk']} />
        </button>
        {/* A new key on every press starts the pop again. */}
        <span key={honks} className={styles['honk']} data-on={honks > 0 || undefined} aria-hidden="true">
          <span className={styles['bubble']}>पों पों!</span>
        </span>
      </div>
      <Strip name="dividers/tile-road" eager motion="roll-back" className={styles['road']} />
    </section>
  );
}
