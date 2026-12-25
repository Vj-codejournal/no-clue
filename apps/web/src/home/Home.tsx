import { useDeferredValue, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useCampaign } from '../api/queries.ts';
import { jelly } from '../art/jelly.ts';
import { onScreen } from '../art/onScreen.ts';
import { Dares } from '../dares/Dares.tsx';
import { DareWall } from '../dares/DareWall.tsx';
import { Products } from '../products/Products.tsx';
import { problemText } from '../toast.tsx';
import { s } from '../strings.ts';
import { Trip } from '../trip/Trip.tsx';
import { Button, Skeleton } from '../ui/index.ts';
import { Crossing } from './Crossing.tsx';
import { Hero } from './Hero.tsx';
import styles from './Home.module.css';
import { Bumper, PurpleDrip, WallTop } from './Joins.tsx';

export function Home() {
  const { data, error, refetch, isFetching } = useCampaign();
  // Starts empty, like the page that was written at build time, even if the numbers are already in.
  // Then the sections below the first screen are a lot to draw at once. Deferred, React does it in
  // small steps, and the page keeps answering to scrolls and taps meanwhile.
  const campaign = useDeferredValue(data ?? null, null);
  useSection(Boolean(campaign ?? error));
  const problem = !campaign && error && (
    <div className={styles['problem']} role="alert">
      <p>{problemText(error)}</p>
      <Button tone="lime" busy={isFetching} onClick={() => void refetch()}>
        {s.retry}
      </Button>
    </div>
  );
  const waiting = problem || <Skeleton height="32rem" label={s.loading} />;
  return (
    <>
      <Hero price={campaign?.products[0]?.price} />
      <Crossing />
      <section id="map" className={styles['map']} aria-labelledby="map-title">
        <div className={styles['inner']}>
          <h2 id="map-title">{s.map.title}</h2>
          {campaign ? <Trip campaign={campaign} /> : waiting}
        </div>
      </section>
      <PurpleDrip />
      <section id="pouches" className={styles['pouches']} aria-labelledby="pouches-title">
        <div className={styles['inner']}>
          <div className={styles['offer']}>
            <h2 id="pouches-title">{s.products.title}</h2>
            <p className={styles['intro']}>{s.products.body}</p>
            <img ref={onScreen} src={jelly.box} alt="" width={722} height={659} loading="lazy" decoding="async" />
          </div>
          {campaign ? <Products products={campaign.products} /> : waiting}
        </div>
      </section>
      <Bumper />
      <section id="dares" className={styles['dares']} aria-labelledby="dares-title">
        <div className={styles['inner']}>{campaign ? <Dares campaign={campaign} /> : waiting}</div>
      </section>
      <WallTop />
      <section className={styles['wall']} aria-labelledby="wall-title">
        <div className={styles['inner']}>
          <h2 id="wall-title">{s.dares.wallTitle}</h2>
          <p className={styles['intro']}>{s.dares.wallBody}</p>
          {campaign ? <DareWall campaign={campaign} /> : waiting}
        </div>
      </section>
    </>
  );
}

/** Goes to the section that the address names, once the sections above it are drawn and have their real height. */
function useSection(drawn: boolean): void {
  const { hash, key } = useLocation();
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    if (!drawn || arrived.current === key) return;
    // Coming from elsewhere starts at the section. A link on this page glides there.
    const behavior = arrived.current === null ? 'instant' : 'auto';
    arrived.current = key;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior });
    document.documentElement.dataset['glide'] = '';
  }, [drawn, hash, key]);
}
