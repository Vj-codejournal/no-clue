import type { Stop, StopState } from '@by/shared';
import { useId } from 'react';
import { longDate, s } from '../strings.ts';
import { Button, Dialog } from '../ui/index.ts';
import styles from './Postcard.module.css';
import { Stamp } from './Stamp.tsx';

interface PostcardProps {
  stops: Stop[];
  /** Which stop is open, or null when it is closed. */
  index: number | null;
  stateAt: (index: number) => StopState;
  onGo: (index: number) => void;
  onClose: () => void;
  onFind: () => void;
}

/** One stamp, big enough to see it move, with what happens in that city. */
export function Postcard({ stops, index, stateAt, onGo, onClose, onFind }: PostcardProps) {
  const title = useId();
  const stop = index === null ? undefined : stops[index];
  return (
    <Dialog open={!!stop} onClose={onClose} labelledBy={title} closeLabel={s.close} className={styles['postcard']}>
      {stop && index !== null && (
        <div className={styles['inside']}>
          {/* A new key for every city lets the stamp land again. */}
          <Stamp key={stop.id} id={stop.id} visited={stateAt(index) === 'visited'} className={styles['stamp']} />
          <div className={styles['words']}>
            <div aria-live="polite">
              <p className={styles['kicker']}>
                {s.map.number(index + 1, stops.length)}, {s.map[stateAt(index)].toLowerCase()}
              </p>
              <h2 id={title}>{stop.name}</h2>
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
            <Button tone="lime" wide onClick={onFind}>
              {s.map.find}
            </Button>
            <div className={styles['turn']}>
              <Button tone="paper" aria-label={s.map.before} disabled={index === 0} onClick={() => onGo(index - 1)}>
                <Arrow back />
              </Button>
              <Button tone="paper" aria-label={s.map.after} disabled={index === stops.length - 1} onClick={() => onGo(index + 1)}>
                <Arrow />
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 32 20" width="32" height="20" aria-hidden="true" data-back={back || undefined} className={styles['arrow']}>
      <path d="M2 10h25M19 3l8 7-8 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
