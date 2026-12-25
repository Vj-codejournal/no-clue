import type { Buyer, OrderStatus } from '@by/shared';
import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isPretend } from '../api/index.ts';
import { useBuyer, useCancelOrder, useForgetBuyer } from '../api/queries.ts';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import { VerifyForm } from '../dares/VerifyForm.tsx';
import { dateTime, money, s } from '../strings.ts';
import { problemText, useToast } from '../toast.tsx';
import { Button, buttonClass, Dialog, Skeleton } from '../ui/index.ts';
import styles from './Order.module.css';

/** One page for three moments: just ordered, checking later, and finding an order again. */
export default function Order() {
  const { data: buyer, isPending } = useBuyer();
  const { state } = useLocation() as { state: { justPlaced?: boolean } | null };
  if (isPending) {
    return (
      <section className={styles['page']}>
        <div className={styles['inner']}>
          <Skeleton height="30rem" label={s.loading} />
        </div>
      </section>
    );
  }
  return buyer ? <Found buyer={buyer} fresh={state?.justPlaced === true} /> : <Find />;
}

function Find() {
  return (
    <section className={styles['page']}>
      <div className={styles['inner']}>
        <div className={styles['find']}>
          <Scene name="order-check" className={styles['guard']} />
          <div className={styles['card']}>
            <h1>{s.order.findTitle}</h1>
            <p>{s.order.findBody}</p>
            <VerifyForm submit={s.order.find} />
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS: readonly OrderStatus[] = ['reserved', 'paid', 'shipped', 'delivered'];

function Found({ buyer, fresh }: { buyer: Buyer; fresh: boolean }) {
  const { order } = buyer;
  const toast = useToast();
  const cancelled = order.status === 'cancelled';
  const copy = () =>
    navigator.clipboard.writeText(order.orderNumber).then(
      () => toast(s.order.copied),
      () => toast(s.order.copyFailed),
    );
  return (
    <section className={styles['page']} data-fresh={fresh || undefined}>
      {fresh && !cancelled && (
        <>
          <Strip name="dividers/party-lights" motion="sway" className={styles['lights']} />
          <Scene name="baraat" label={s.order.baraat} eager className={styles['baraat']} />
        </>
      )}
      <div className={styles['inner']}>
        <h1>{fresh && !cancelled ? s.order.newTitle(order.firstName) : s.order.title}</h1>
        <p className={styles['lead']}>{fresh && !cancelled ? (isPretend ? s.pretend.newBody : s.order.newBody) : s.order.statusLine[order.status]}</p>
        <div className={styles['columns']}>
          <div className={styles['card']}>
            <p className={styles['label']}>{s.order.number}</p>
            <p className={styles['number']}>
              <strong>{order.orderNumber}</strong>
              <Button tone="lime" onClick={() => void copy()}>
                {s.order.copy}
              </Button>
            </p>
            <p>{isPretend ? s.pretend.order : s.order.keep}</p>
            <ul className={styles['items']}>
              {order.items.map((item) => (
                <li key={item.productId}>
                  <span>
                    {item.name}, {s.boxes(item.quantity)}
                  </span>
                  <span>{money(item.price * item.quantity)}</span>
                </li>
              ))}
              <li className={styles['total']}>
                <span>{s.checkout.total}</span>
                <strong>{money(order.total)}</strong>
              </li>
            </ul>
            <p>{s.order.going(order.city)}</p>
          </div>
          <div className={styles['side']}>
            <Steps buyer={buyer} />
            <div className={styles['actions']}>
              {!cancelled && (
                <Link className={buttonClass({ size: 'lg', wide: true })} to="/#dares">
                  {s.order.dare}
                </Link>
              )}
              <Link className={buttonClass({ tone: 'paper', wide: true })} to="/#map">
                {s.order.follow}
              </Link>
              <Leave canCancel={order.status === 'reserved'} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Steps({ buyer: { order } }: { buyer: Buyer }) {
  const timeOf = (status: OrderStatus) => order.events.find((e) => e.status === status)?.at;
  const steps = order.status === 'cancelled' ? order.events.map((e) => e.status) : STEPS;
  return (
    <ol className={styles['steps']}>
      {steps.map((status) => {
        const at = timeOf(status);
        return (
          <li key={status} data-done={at ? true : undefined} aria-current={status === order.status ? 'step' : undefined}>
            <strong>{s.order.status[status]}</strong>
            {at && <time dateTime={at}>{dateTime(at)}</time>}
          </li>
        );
      })}
    </ol>
  );
}

function Leave({ canCancel }: { canCancel: boolean }) {
  const [asking, setAsking] = useState(false);
  const title = useId();
  const toast = useToast();
  const cancel = useCancelOrder();
  const forget = useForgetBuyer();
  return (
    <div className={styles['leave']}>
      {canCancel && (
        <button type="button" onClick={() => setAsking(true)}>
          {s.order.cancel}
        </button>
      )}
      <button type="button" onClick={() => forget.mutate()}>
        {s.order.leave}
      </button>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={title} closeLabel={s.close}>
        <div className={styles['ask']}>
          <h2 id={title}>{s.order.cancelTitle}</h2>
          <p>{s.order.cancelBody}</p>
          <Button
            busy={cancel.isPending}
            onClick={() =>
              cancel.mutate(undefined, {
                onSuccess: () => toast(s.order.cancelled),
                onError: (error) => toast(problemText(error)),
                onSettled: () => setAsking(false),
              })
            }
          >
            {s.order.cancelYes}
          </Button>
          <Button tone="lime" onClick={() => setAsking(false)}>
            {s.order.cancelNo}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
