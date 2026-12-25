import { progressOf, type Campaign } from '@by/shared';
import { jelly } from '../art/jelly.ts';
import { num, s } from '../strings.ts';
import styles from './MilestoneList.module.css';

export function MilestoneList({ campaign }: { campaign: Campaign }) {
  const { active, toGo } = progressOf(campaign.preorders, campaign.milestones);
  return (
    <div className={styles['wrap']}>
      <h2>{s.milestones.title}</h2>
      <p>{s.milestones.note}</p>
      <ol className={styles['list']}>
        {campaign.milestones.map((m) => {
          const state = campaign.preorders >= m.target ? 'hit' : m === active ? 'active' : 'ahead';
          return (
            <li key={m.target} data-state={state}>
              <img src={state === 'hit' ? jelly.chestOpenSmall : jelly.chestShutSmall} alt="" width={60} height={60} />
              <div>
                <strong className={styles['target']}>{num(m.target)}</strong>
                <p className={styles['reward']}>{m.reward}</p>
                {m.dare && (
                  <p className={styles['dare']}>
                    {s.milestones.dare} {m.dare}
                  </p>
                )}
              </div>
              <span className={styles['state']}>
                {state === 'hit' ? s.milestones.hit : state === 'active' ? s.milestones.active(toGo) : s.milestones.ahead}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
