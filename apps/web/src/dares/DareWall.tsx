import type { Campaign, WallDare } from '@by/shared';
import type { CSSProperties } from 'react';
import { onScreen } from '../art/onScreen.ts';
import { Scene, sceneNames, type SceneName } from '../art/Scene.tsx';
import { s, shortDate } from '../strings.ts';
import styles from './DareWall.module.css';

const poster = (art: string | null): SceneName | null => {
  const name = `dares/${art}`;
  return sceneNames.has(name) ? (name as SceneName) : null;
};

export function DareWall({ campaign }: { campaign: Campaign }) {
  if (campaign.dares.length === 0) return <p className={styles['empty']}>{s.dares.wallEmpty}</p>;
  return (
    <ul className={styles['wall']}>
      {campaign.dares.map((dare, i) => (
        <li key={dare.id} ref={onScreen} style={{ '--i': i % 6 } as CSSProperties}>
          <Note dare={dare} campaign={campaign} />
        </li>
      ))}
    </ul>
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
