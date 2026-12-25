import { MAX_BOXES_PER_ORDER, type Flavour, type Product } from '@by/shared';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { pouches } from '../art/jelly.ts';
import { onScreen } from '../art/onScreen.ts';
import { Scene } from '../art/Scene.tsx';
import { cartSize, useCart } from '../cart.ts';
import { money, s } from '../strings.ts';
import { useToast } from '../toast.tsx';
import { Button, buttonClass, Stepper } from '../ui/index.ts';
import styles from './PouchCard.module.css';

interface PouchCardProps {
  product: Product;
  /** Flavour names, for the list of what's in the box. */
  names: Partial<Record<Flavour, string>>;
  quantity: number;
  onQuantity: (quantity: number) => void;
}

/** One product: a front that sells, a back that explains, and its cart and sold-out states. */
export function PouchCard({ product, names, quantity, onQuantity }: PouchCardProps) {
  const [open, setOpen] = useState(false);
  const title = useId();
  const showBack = useRef<HTMLButtonElement>(null);
  const showFront = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const total = cartSize(useCart());
  const inCart = quantity > 0 && !product.soldOut;

  const change = (next: number) => {
    if (next > quantity && total >= MAX_BOXES_PER_ORDER) toast(s.products.limit(MAX_BOXES_PER_ORDER));
    else onQuantity(next);
  };
  const flip = (next: boolean) => {
    setOpen(next);
    // The button just pressed is about to be hidden, so its partner takes the focus.
    requestAnimationFrame(() => (next ? showFront : showBack).current?.focus({ preventScroll: true }));
  };
  const buy = product.soldOut ? (
    <Button size="lg" wide disabled>
      {s.products.soldOut}
    </Button>
  ) : inCart ? (
    <Link className={buttonClass({ size: 'lg', wide: true, tone: 'lime' })} to="/checkout" viewTransition>
      {s.products.checkout}
    </Link>
  ) : (
    <Button size="lg" wide onClick={() => change(1)}>
      {s.products.add(money(product.price))}
    </Button>
  );

  return (
    <article ref={onScreen} className={styles['card']} data-flavour={product.flavour} data-open={open || undefined} aria-labelledby={title}>
      <div className={styles['sheet']}>
        <div className={styles['front']} inert={open}>
          <div className={styles['stage']}>
            <span className={styles['rays']} aria-hidden="true" />
            {product.soldOut ? (
              <Scene key="sold-out" name="sold-out" label={s.products.soldOut} className={styles['shop']} />
            ) : inCart ? (
              <Scene key="jhola" name="jhola" className={styles['jhola']} />
            ) : (
              <button
                type="button"
                className={styles['pouch']}
                aria-label={`${s.products.pouchAlt(product.name)}. ${s.products.inside}`}
                onClick={() => flip(true)}
              >
                <img src={pouches[product.flavour]} alt="" width={311} height={494} loading="lazy" decoding="async" />
              </button>
            )}
          </div>
          <div className={styles['words']}>
            <h3 id={title}>{product.name}</h3>
            {product.soldOut ? (
              <p className={styles['line']}>{s.products.soldOutBody(product.name)}</p>
            ) : inCart ? (
              <div className={styles['added']} role="status">
                <p>
                  <strong>{s.products.added}</strong>
                  <br />
                  {s.products.addedBody(quantity, product.name)}
                </p>
                <Stepper
                  value={quantity}
                  max={MAX_BOXES_PER_ORDER}
                  onChange={change}
                  lessLabel={s.products.less(product.name)}
                  moreLabel={s.products.more(product.name)}
                  valueLabel={s.products.quantity(product.name)}
                />
              </div>
            ) : (
              <p className={styles['line']}>{product.tagline}</p>
            )}
            <p className={styles['price']}>
              <strong>{money(product.price)}</strong> {s.products.box}
            </p>
            {buy}
            <button ref={showBack} type="button" className={styles['turn']} onClick={() => flip(true)}>
              {s.products.inside}
            </button>
          </div>
        </div>

        <div className={styles['back']} inert={!open}>
          <h3>{product.name}</h3>
          <dl>
            <div>
              <dt>{s.products.taste}</dt>
              <dd>{product.taste}</dd>
            </div>
            <div>
              <dt>{s.products.pack}</dt>
              <dd>
                <span className={styles['six']} aria-hidden="true">
                  {product.contents.flatMap(({ flavour, count }) =>
                    Array.from({ length: count }, (_, i) => (
                      <img key={`${flavour}${i}`} src={pouches[flavour]} alt="" width={311} height={494} loading="lazy" decoding="async" />
                    )),
                  )}
                </span>
                {s.products.packLine(product.contents.map((c) => ({ name: names[c.flavour] ?? c.flavour, count: c.count })))}
              </dd>
            </div>
            <div>
              <dt>{s.products.ingredients}</dt>
              <dd>{product.ingredients}</dd>
            </div>
          </dl>
          <div className={styles['backActions']}>
            {buy}
            <button ref={showFront} type="button" className={styles['turn']} onClick={() => flip(false)}>
              {s.products.back}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

