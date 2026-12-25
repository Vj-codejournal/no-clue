import { barFill, progressOf, type Campaign, type Milestone } from '@by/shared';
import { useId, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useBuyer, useCampaign } from '../api/queries.ts';
import badge from '../art/badge.svg';
import { jelly } from '../art/jelly.ts';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import { cartSize, useCart } from '../cart.ts';
import { num, s } from '../strings.ts';
import styles from './Header.module.css';
import { MilestoneList } from './MilestoneList.tsx';

export function Header() {
  const { data: campaign } = useCampaign();
  const { data: buyer } = useBuyer();
  const inCart = cartSize(useCart());
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    // Escape closes the list from anywhere inside; the button itself opens and closes it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <header
      className={styles['header']}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <div className={styles['bar']}>
        <Link className={styles['logo']} to="/" aria-label={s.header.home}>
          <img src={badge} alt="" width={96} height={44} />
        </Link>
        <p className={styles['count']}>
          {campaign && (
            <>
              {/* Remounting on a new number replays the bump. */}
              <strong key={campaign.preorders}>{num(campaign.preorders)}</strong> {s.header.preorders(campaign.preorders)}
            </>
          )}
        </p>
        <nav className={styles['links']}>
          {buyer && (
            <Link className={styles['mine']} to="/order">
              {s.header.order}
            </Link>
          )}
          <Link className={styles['cart']} to="/checkout" aria-label={s.header.cart(inCart)}>
            <JholaIcon />
            {inCart > 0 && (
              <span key={inCart} className={styles['badge']} aria-hidden="true">
                {inCart}
              </span>
            )}
          </Link>
        </nav>
        <div className={styles['progress']}>
          {campaign && (
            <Progress campaign={campaign} open={open} panel={panel} onToggle={() => setOpen((v) => !v)} />
          )}
        </div>
      </div>
      <Strip name="dividers/fringe" eager className={styles['fringe']} />
      <div id={panel} className={styles['panel']} hidden={!open}>
        {open && campaign && <MilestoneList campaign={campaign} />}
      </div>
    </header>
  );
}

function Progress({ campaign, open, panel, onToggle }: { campaign: Campaign; open: boolean; panel: string; onToggle: () => void }) {
  const { preorders, milestones } = campaign;
  const { active, toGo } = progressOf(preorders, milestones);
  const line = active ? s.header.toGo(toGo, active.reward) : null;
  return (
    <button
      type="button"
      className={styles['toggle']}
      aria-expanded={open}
      aria-controls={panel}
      onClick={onToggle}
      style={{ '--fill': barFill(preorders, milestones) } as CSSProperties}
    >
      <span className={styles['spoken']}>{s.header.barValue(preorders, active?.target ?? null)}. </span>
      <span className={styles['track']} aria-hidden="true">
        <span className={styles['tube']}>
          <span className={styles['jelly']} />
        </span>
        <span className={styles['rider']}>
          <span className={styles['auto']}>
            <Scene key={preorders} name="auto-small" eager />
          </span>
        </span>
        {milestones.map((m, i) => (
          <Node key={m.target} milestone={m} at={(i + 1) / milestones.length} state={preorders >= m.target ? 'hit' : m === active ? 'active' : 'ahead'} />
        ))}
      </span>
      <span className={styles['next']}>
        {line ? (
          <>
            <strong>{line.count}</strong>
            {line.rest}
          </>
        ) : (
          <strong>{s.header.allDone}</strong>
        )}
        <span className={styles['spoken']}>. {s.header.seeAll}</span>
        <svg className={styles['chevron']} viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1.5 1.5 6 6l4.5-4.5" />
        </svg>
      </span>
    </button>
  );
}

function Node({ milestone, at, state }: { milestone: Milestone; at: number; state: 'hit' | 'active' | 'ahead' }) {
  return (
    <span className={styles['node']} data-state={state} style={{ '--at': `${at * 100}%` } as CSSProperties}>
      <img src={state === 'hit' ? jelly.chestOpenSmall : jelly.chestShutSmall} alt="" width={40} height={40} />
      <span className={styles['target']}>{num(milestone.target)}</span>
      <span className={styles['reward']}>{milestone.reward}</span>
    </span>
  );
}

function JholaIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path className={styles['handle']} d="M10 14V9.5a6 6 0 0 1 12 0V14" />
      <path className={styles['bag']} d="M5.5 12.5h21l-1.8 13.2a3 3 0 0 1-3 2.6H10.3a3 3 0 0 1-3-2.6z" />
      <path className={styles['trim']} d="m6.5 17.5 3.2 3 3.2-3 3.1 3 3.2-3 3.2 3 3.2-3" />
    </svg>
  );
}
