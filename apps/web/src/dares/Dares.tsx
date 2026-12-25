import type { Buyer, BuyerDare, Campaign } from '@by/shared';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBuyer, useForgetBuyer } from '../api/queries.ts';
import { jelly } from '../art/jelly.ts';
import { onScreen } from '../art/onScreen.ts';
import { Scene } from '../art/Scene.tsx';
import { s, shortDate } from '../strings.ts';
import { Button, LinkButton, Skeleton } from '../ui/index.ts';
import styles from './Dares.module.css';
import { VerifyForm } from './VerifyForm.tsx';
import { WriteDare } from './WriteDare.tsx';

export function Dares({ campaign }: { campaign: Campaign }) {
  const { data: buyer, isPending } = useBuyer();
  return (
    <div className={styles['dares']}>
      <Scene name="dam-hai" without={['ground', 'petals', 'lettering']} className={styles['hand']} />
      <div className={styles['head']}>
        <h2 id="dares-title">{s.dares.title}</h2>
        <p>{s.dares.body}</p>
      </div>
      <div className={styles['box']}>
        {isPending ? (
          <Skeleton height="26rem" label={s.loading} />
        ) : buyer ? (
          <Unlocked buyer={buyer} campaign={campaign} />
        ) : (
          <Locked />
        )}
      </div>
    </div>
  );
}

function Locked() {
  const [verifying, setVerifying] = useState(false);
  if (verifying) {
    return (
      <div className={styles['card']} key="verify" data-state="verify">
        <Scene name="order-check" className={styles['guard']} />
        <div className={styles['words']}>
          <h3>{s.dares.verifyTitle}</h3>
          <p>{s.dares.verifyBody}</p>
          <VerifyForm submit={s.dares.verify} />
          <Button tone="quiet" wide onClick={() => setVerifying(false)}>
            {s.dares.back}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className={styles['card']} key="locked" data-state="locked">
      <img ref={onScreen} className={styles['chest']} src={jelly.chestShut} alt="" width={601} height={528} loading="lazy" decoding="async" />
      <div className={styles['words']}>
        <h3>{s.dares.lockedTitle}</h3>
        <p>{s.dares.lockedBody}</p>
        <div className={styles['actions']}>
          <LinkButton href="#pouches" size="lg" wide>
            {s.dares.lockedOrder}
          </LinkButton>
          <Button tone="quiet" wide onClick={() => setVerifying(true)}>
            {s.dares.lockedVerify}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Unlocked({ buyer, campaign }: { buyer: Buyer; campaign: Campaign }) {
  const forget = useForgetBuyer();
  const latest = buyer.dares[0];
  // The answer to the last dare stays up until the buyer starts a new one.
  const [writingAfter, setWritingAfter] = useState<string | null>(null);
  const cancelled = buyer.order.status === 'cancelled';
  const writing = !cancelled && buyer.daresLeft > 0 && (!latest || writingAfter === latest.id);
  const another = latest && latest.status !== 'pending' && buyer.daresLeft > 0 && !cancelled && (
    <Button tone="lime" wide onClick={() => setWritingAfter(latest.id)}>
      {s.dares.another}
    </Button>
  );
  return (
    <>
      {writing ? (
        <div className={styles['card']} key="write" data-state="write">
          <img className={styles['chest']} src={jelly.chestOpen} alt="" width={631} height={722} loading="lazy" decoding="async" />
          <div className={styles['words']}>
            <h3>{s.dares.writeTitle(buyer.order.firstName)}</h3>
            <WriteDare daresLeft={buyer.daresLeft} onSent={() => setWritingAfter(null)} />
          </div>
        </div>
      ) : cancelled || !latest ? (
        <div className={styles['card']} key="closed">
          <div className={styles['words']}>
            <h3>{s.dares.lockedTitle}</h3>
            <p>{s.dares.cancelled}</p>
          </div>
        </div>
      ) : (
        <Answer dare={latest} campaign={campaign} done={buyer.daresLeft === 0}>
          {another}
        </Answer>
      )}
      <p className={styles['who']}>
        <Link to="/order">{buyer.order.orderNumber}</Link>
        <button type="button" onClick={() => forget.mutate()}>
          {s.dares.notYou}
        </button>
      </p>
    </>
  );
}

function Answer({ dare, campaign, done, children }: { dare: BuyerDare; campaign: Campaign; done: boolean; children: React.ReactNode }) {
  const stop = campaign.stops.find((x) => x.id === dare.stopId);
  const view = {
    pending: { scene: 'dare-sent', title: s.dares.sentTitle, body: s.dares.sentBody },
    approved: {
      scene: 'dare-picked',
      title: s.dares.pickedTitle,
      body: stop
        ? s.dares.pickedEvent(stop.name, shortDate(stop.date))
        : dare.milestone
          ? s.dares.pickedMilestone(dare.milestone)
          : s.dares.pickedPlain,
    },
    rejected: { scene: null, title: s.dares.rejectedTitle, body: s.dares.rejectedBody },
  } as const;
  const { scene, title, body } = view[dare.status];
  return (
    <div className={styles['card']} key={`${dare.id}${dare.status}`} data-state={dare.status} aria-live="polite">
      {scene ? (
        <Scene name={scene} className={styles['picture']} />
      ) : (
        <Scene name="bits/chappal" className={styles['chappal']} />
      )}
      <div className={styles['words']}>
        <h3>{title}</h3>
        <blockquote className={styles['quote']}>{dare.text}</blockquote>
        <p>{body}</p>
        {done && dare.status !== 'pending' && (
          <p>
            <strong>{s.dares.doneTitle}.</strong> {s.dares.doneBody}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
