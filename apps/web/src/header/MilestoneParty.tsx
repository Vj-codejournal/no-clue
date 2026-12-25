import { milestonesCrossed, progressOf, type Milestone } from '@by/shared';
import { useId, useState, type CSSProperties } from 'react';
import { useCampaign } from '../api/queries.ts';
import { Scene } from '../art/Scene.tsx';
import { s } from '../strings.ts';
import { Button, Dialog } from '../ui/index.ts';
import styles from './MilestoneParty.module.css';

/** Watches the counter and throws a party at the moment a target is crossed. */
export function MilestoneParty() {
  const { data: campaign } = useCampaign();
  const title = useId();
  const [seen, setSeen] = useState<number | null>(null);
  const [hit, setHit] = useState<Milestone | null>(null);

  // Compared while rendering, so the party and the new number appear together.
  if (campaign && campaign.preorders !== seen) {
    setSeen(campaign.preorders);
    if (seen !== null) {
      const crossed = milestonesCrossed(seen, campaign.preorders, campaign.milestones).at(-1);
      if (crossed) setHit(crossed);
    }
  }
  if (!campaign) return null;
  const { active } = progressOf(campaign.preorders, campaign.milestones);
  const close = () => setHit(null);
  return (
    <Dialog open={hit !== null} onClose={close} labelledBy={title} closeLabel={s.close} className={styles['party']}>
      {hit && (
        <div className={styles['inside']}>
          <Confetti />
          <Scene name="pot-burst" className={styles['pot']} eager />
          <h2 id={title}>{s.milestoneHit.title(hit.target)}</h2>
          <p className={styles['reward']}>{s.milestoneHit.reward(hit.reward)}</p>
          <p>
            {s.milestoneHit.body} {active ? s.milestoneHit.next(active.target, active.reward) : s.milestoneHit.last}
          </p>
          <Button size="lg" onClick={close}>
            {s.milestoneHit.close}
          </Button>
        </div>
      )}
    </Dialog>
  );
}

const PIECES = Array.from({ length: 26 }, (_, i) => i);
const COLOURS = ['--orange', '--lime', '--pink', '--marigold', '--teal', '--paper'];

function Confetti() {
  return (
    <div className={styles['confetti']} aria-hidden="true">
      {PIECES.map((i) => (
        <i
          key={i}
          style={
            {
              '--left': `${(i * 37) % 100}%`,
              '--delay': `${450 + ((i * 53) % 700)}ms`,
              '--turn': `${((i * 97) % 720) - 360}deg`,
              '--colour': `var(${COLOURS[i % COLOURS.length]})`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
