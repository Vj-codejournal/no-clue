import { tripOf, type Campaign, type Stop, type StopState } from '@by/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { longDate, s, shortDate } from '../strings.ts';
import { Button, cx } from '../ui/index.ts';
import { Postcard } from './Postcard.tsx';
import { RouteMap } from './RouteMap.tsx';
import { Stamp } from './Stamp.tsx';
import styles from './Trip.module.css';

const FIRST_HOP = 700;
const NEXT_HOP = 1_250;

export function Trip({ campaign }: { campaign: Campaign }) {
  const trip = tripOf(campaign);
  const last = campaign.stops.length - 1;
  // Where the auto is drawn. It starts one city back and drives in once the map is seen.
  const [drawn, setDrawn] = useState(Math.max(0, trip.index - 1));
  const [seen, setSeen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [whole, setWhole] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const map = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!seen || drawn === trip.index) return;
    // Sent back by the crew, or motion is off: no driving, just be there.
    const jump = drawn > trip.index || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(
      () => setDrawn(jump ? trip.index : drawn + 1),
      jump ? 0 : drawn === 0 || drawn === trip.index - 1 ? FIRST_HOP : NEXT_HOP,
    );
    return () => clearTimeout(timer);
  }, [seen, drawn, trip.index]);

  const watch = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /** The map goes to a picked city by itself, so it is there when the postcard closes. */
  const pick = (index: number) => {
    setPicked(index);
    setWhole(false);
    setOpen(index);
  };

  const arrived = drawn === trip.index;
  const shownIndex = picked ?? Math.min(drawn + 1, last);
  const shown = campaign.stops[shownIndex];
  const here = campaign.stops[drawn];
  if (!shown || !here) return null;
  const stateAt = (i: number): StopState => (i < drawn ? 'visited' : i === drawn ? 'current' : 'upcoming');

  return (
    <div className={styles['trip']}>
      <p className={styles['now']}>
        {drawn === last ? s.map.finished(here.name) : s.map.now(here.name)}{' '}
        <span>{s.map.count(drawn === last ? campaign.stops.length : drawn, campaign.stops.length)}</span>
      </p>
      <div className={styles['map']} ref={watch}>
        <div ref={map} className={styles['anchor']} />
        <RouteMap
          stops={campaign.stops}
          drawn={drawn}
          picked={picked}
          whole={whole}
          label={s.map.summary(trip.current?.name ?? '', trip.next?.name ?? null)}
        />
        <div className={styles['tools']}>
          <Button tone="paper" onClick={() => setWhole((v) => !v)} aria-pressed={whole}>
            {whole ? s.map.follow : s.map.whole}
          </Button>
          {trip.index > 0 && (
            <Button
              tone="lime"
              disabled={!arrived}
              onClick={() => {
                setPicked(null);
                setDrawn(0);
              }}
            >
              {s.map.replay}
            </Button>
          )}
        </div>
      </div>
      <StopCard
        key={shown.id}
        stop={shown}
        index={shownIndex}
        state={stateAt(shownIndex)}
        next={shownIndex === drawn + 1}
        onOpen={() => pick(shownIndex)}
      />
      <StampRow
        stops={campaign.stops}
        stateAt={stateAt}
        centre={trip.index}
        picked={shownIndex}
        onPick={pick}
      />
      <Postcard
        stops={campaign.stops}
        index={open}
        stateAt={stateAt}
        onGo={pick}
        onClose={() => setOpen(null)}
        onFind={() => {
          setOpen(null);
          map.current?.scrollIntoView({ block: 'start' });
        }}
      />
    </div>
  );
}

const stateWord = (state: StopState) => s.map[state];

/** The callout: the next city, or whichever stamp was tapped. */
interface StopCardProps {
  stop: Stop;
  index: number;
  state: StopState;
  next: boolean;
  onOpen: () => void;
}
function StopCard({ stop, index, state, next, onOpen }: StopCardProps) {
  return (
    <article className={styles['card']} data-state={state} aria-live="polite">
      <button type="button" className={styles['cardStamp']} aria-label={s.map.open(stop.name)} onClick={onOpen}>
        <Stamp id={stop.id} visited={state === 'visited'} />
      </button>
      <div>
        <p className={styles['kicker']}>{next ? s.map.next : stateWord(state)}</p>
        <h3>{stop.name}</h3>
        <p className={styles['date']}>
          <time dateTime={stop.date}>{longDate(stop.date)}</time>
        </p>
        <p>{stop.happening}</p>
        {stop.dare && (
          <p className={styles['dare']}>
            <strong>{s.map.dare}:</strong> {stop.dare}
          </p>
        )}
      </div>
      <span className={styles['number']} aria-hidden="true">
        {index + 1}
      </span>
    </article>
  );
}

interface StampRowProps {
  stops: Stop[];
  stateAt: (index: number) => StopState;
  centre: number;
  picked: number;
  onPick: (index: number) => void;
}

function StampRow({ stops, stateAt, centre, picked, onPick }: StampRowProps) {
  const row = useRef<HTMLOListElement>(null);
  // Opens with the auto's city in the middle of the row.
  useEffect(() => {
    const list = row.current;
    const item = list?.children[centre];
    if (list && item instanceof HTMLElement) {
      list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
    }
  }, [centre]);
  return (
    <div className={styles['stamps']}>
      <h3>{s.map.strip}</h3>
      <p>{s.map.stripHint}</p>
      <ol ref={row}>
        {stops.map((stop, i) => {
          const state = stateAt(i);
          return (
            <li key={stop.id} data-state={state}>
              <button
                type="button"
                className={cx(i === picked && styles['picked'])}
                aria-pressed={i === picked}
                aria-label={s.map.stop(stop.name, stateWord(state), shortDate(stop.date))}
                onClick={() => onPick(i)}
              >
                <Stamp id={stop.id} visited={state === 'visited'} still={state !== 'current'} />
                <span className={styles['when']}>{state === 'current' ? s.map.current : shortDate(stop.date)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
