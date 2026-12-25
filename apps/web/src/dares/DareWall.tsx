import type { Campaign, WallDare } from '@by/shared';
import { useSyncExternalStore, type CSSProperties } from 'react';
import { onScreen } from '../art/onScreen.ts';
import { Scene, sceneNames, type SceneName } from '../art/Scene.tsx';
import { s, shortDate } from '../strings.ts';
import { LinkButton } from '../ui/index.ts';
import styles from './DareWall.module.css';

const poster = (art: string | null): SceneName | null => {
  const name = `dares/${art}`;
  return sceneNames.has(name) ? (name as SceneName) : null;
};

/** About how tall a note is, in rem. Only used to decide which column it goes in. */
const POSTER = 31;
const PLAIN = 11.5;
const heightOf = (dare: WallDare) => (poster(dare.art) ? POSTER : PLAIN);

const WIDE = '(min-width: 60rem)';
const MIDDLE = '(min-width: 42rem)';
const subscribe = (changed: () => void) => {
  const queries = [WIDE, MIDDLE].map((query) => matchMedia(query));
  for (const query of queries) query.addEventListener('change', changed);
  return () => {
    for (const query of queries) query.removeEventListener('change', changed);
  };
};
const useColumns = () => useSyncExternalStore(subscribe, () => (matchMedia(WIDE).matches ? 3 : matchMedia(MIDDLE).matches ? 2 : 1));

interface Column {
  height: number;
  dares: WallDare[];
}

/** Every note goes in the shortest column, so they stay level however tall the notes are. */
function hang(dares: WallDare[], count: number): Column[] {
  const columns = Array.from({ length: count }, (): Column => ({ height: 0, dares: [] }));
  for (const dare of dares) {
    const shortest = columns.reduce((low, column) => (column.height < low.height ? column : low));
    shortest.dares.push(dare);
    shortest.height += heightOf(dare);
  }
  return columns;
}

/** What hangs in the smaller holes. The biggest one is for the visitor's dare. */
const FILLERS: SceneName[] = ['bits/nimbu-mirchi', 'bits/marigold'];

export function DareWall({ campaign }: { campaign: Campaign }) {
  const columns = hang(campaign.dares, useColumns());
  const tallest = Math.max(...columns.map((c) => c.height));
  // The last of the shortest, so the free spot is where the reading ends.
  const free = columns.reduce((low, column, i) => (column.height <= (columns[low]?.height ?? 0) ? i : low), 0);
  const level = tallest - (columns[free]?.height ?? 0) < PLAIN;
  let order = 0;
  let filler = 0;
  return (
    <>
      <div className={styles['wall']}>
        {columns.map((column, c) => {
          const hole = tallest - column.height;
          return (
            <ul key={c}>
              {column.dares.map((dare) => (
                <li key={dare.id} ref={onScreen} style={{ '--i': order++ % 6 } as CSSProperties}>
                  <Note dare={dare} campaign={campaign} />
                </li>
              ))}
              {c === free && !level && (
                <li className={styles['rest']} ref={onScreen}>
                  <Yours />
                </li>
              )}
              {c !== free && hole >= PLAIN && (
                <li className={styles['rest']} ref={onScreen} aria-hidden="true">
                  <Scene name={FILLERS[filler++ % FILLERS.length] ?? 'bits/marigold'} className={styles['filler']} />
                </li>
              )}
            </ul>
          );
        })}
      </div>
      {level && <Yours />}
    </>
  );
}

/** An empty spot on the wall, waiting for the reader's own dare. */
function Yours() {
  return (
    <div className={styles['yours']}>
      <h3>{s.dares.wallYours}</h3>
      <p>{s.dares.wallYoursBody}</p>
      <LinkButton href="#dares">{s.dares.wallWrite}</LinkButton>
    </div>
  );
}

function Note({ dare, campaign }: { dare: WallDare; campaign: Campaign }) {
  const art = poster(dare.art);
  const stop = campaign.stops.find((x) => x.id === dare.stopId);
  const mark = dare.milestone
    ? s.dares.becameMilestone(dare.milestone)
    : stop
      ? s.dares.becameEvent(stop.name, shortDate(stop.date))
      : null;
  return (
    <article className={styles['note']} data-became={dare.became ?? undefined}>
      {art && <Scene name={art} className={styles['poster']} />}
      <p className={styles['text']}>{dare.text}</p>
      <p className={styles['by']}>{s.dares.by(dare.by)}</p>
      {mark && <p className={styles['mark']}>{mark}</p>}
      {dare.became && <Scene name={`bits/seal-${dare.became}`} className={styles['seal']} />}
    </article>
  );
}
