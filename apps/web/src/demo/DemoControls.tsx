import { progressOf, tripOf, type ReviewDare } from '@by/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useBuyer, useCampaign } from '../api/queries.ts';
import { s } from '../strings.ts';
import { Button, Dialog } from '../ui/index.ts';
import { demoApi } from './demoApi.ts';
import styles from './DemoControls.module.css';
import { onDemoChange, update } from './store.ts';

/** Jumps to any state of the site. Only in the demo: the real crew uses the crew room. */
export default function DemoControls() {
  const [open, setOpen] = useState(false);
  const title = useId();
  const client = useQueryClient();
  const { data: campaign } = useCampaign();
  const { data: buyer } = useBuyer();
  useEffect(() => onDemoChange(() => void client.invalidateQueries()), [client]);

  if (!campaign) return null;
  const { next } = tripOf(campaign);
  const { active } = progressOf(campaign.preorders, campaign.milestones);
  const myDare = buyer?.dares[0];
  const close = () => setOpen(false);

  /** The counter shows exactly this many. */
  const setPreorders = (wanted: number) =>
    update((old) => ({ ...old, others: wanted - old.orders.filter((o) => o.status !== 'cancelled').length }));
  const cross = (target: number) => {
    setPreorders(target - 1);
    close();
    setTimeout(() => setPreorders(target), 1_100);
  };
  const review = (decision: ReviewDare) => {
    if (myDare) void demoApi.admin.reviewDare(myDare.id, decision);
    close();
  };
  return (
    <>
      <button type="button" className={styles['open']} onClick={() => setOpen(true)}>
        {s.demo.open}
      </button>
      <Dialog open={open} onClose={close} labelledBy={title} closeLabel={s.close}>
        <h2 id={title} className={styles['title']}>
          {s.demo.title}
        </h2>
        <p className={styles['note']}>{s.demo.note}</p>
        <Group name={s.demo.preorders}>
          <Button tone="paper" onClick={() => (setPreorders(0), close())}>
            {s.demo.states.start}
          </Button>
          <Button tone="paper" onClick={() => (setPreorders(640), close())}>
            {s.demo.states.partway}
          </Button>
          <Button tone="lime" onClick={() => cross(1000)}>
            {s.demo.states.hit}
          </Button>
          <Button tone="paper" onClick={() => (active?.target === 5000 || !active ? setPreorders(5000) : cross(5000), close())}>
            {s.demo.states.done}
          </Button>
        </Group>
        <Group name={s.demo.auto}>
          <Button
            tone="lime"
            disabled={!next}
            onClick={() => {
              if (next) void demoApi.admin.setCurrentStop(next.id);
              close();
              document.getElementById('map')?.scrollIntoView();
            }}
          >
            {next ? s.demo.drive(next.name) : s.demo.arrived}
          </Button>
          <Button tone="paper" onClick={() => void demoApi.admin.setCurrentStop('jammu')}>
            {s.demo.restart}
          </Button>
        </Group>
        <Group name={s.demo.flavours}>
          {campaign.products.map((p) => (
            <Button key={p.id} tone={p.soldOut ? 'night' : 'paper'} aria-pressed={p.soldOut} onClick={() => void demoApi.admin.setSoldOut(p.id, !p.soldOut)}>
              {p.name}
            </Button>
          ))}
        </Group>
        <Group name={s.demo.dares}>
          {myDare ? (
            <>
              <Button tone="paper" onClick={() => review({ decision: 'approve' })}>
                {s.demo.pickPlain}
              </Button>
              <Button tone="paper" onClick={() => review({ decision: 'milestone', milestone: active?.target ?? 5000 })}>
                {s.demo.pickMilestone}
              </Button>
              <Button tone="paper" onClick={() => review({ decision: 'event', stopId: next?.id ?? campaign.currentStopId })}>
                {s.demo.pickEvent}
              </Button>
              <Button tone="paper" onClick={() => review({ decision: 'reject' })}>
                {s.demo.pass}
              </Button>
            </>
          ) : (
            <p>{s.demo.noDare}</p>
          )}
        </Group>
        <p className={styles['crew']}>
          <Link to="/crew" onClick={close}>
            {s.demo.crew}
          </Link>{' '}
          {s.demo.crewHint}
        </p>
      </Dialog>
    </>
  );
}

function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <fieldset className={styles['group']}>
      <legend>{name}</legend>
      <div>{children}</div>
    </fieldset>
  );
}
