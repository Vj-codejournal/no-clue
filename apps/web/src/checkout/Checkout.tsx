import { ApiError, createOrderSchema, INDIAN_STATES, MAX_BOXES_PER_ORDER, type Campaign, type CreateOrderInput, type FieldCode } from '@by/shared';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isPretend } from '../api/index.ts';
import { useCampaign, useCreateOrder } from '../api/queries.ts';
import { pouches } from '../art/jelly.ts';
import { Scene } from '../art/Scene.tsx';
import { cartSize, clearCart, setBoxes, useCart } from '../cart.ts';
import { fieldCodes, textOf } from '../forms.ts';
import { money, s } from '../strings.ts';
import { problemText, useToast } from '../toast.tsx';
import { Button, buttonClass, SelectField, Skeleton, Stepper, TextField } from '../ui/index.ts';
import styles from './Checkout.module.css';

export default function Checkout() {
  const { data: campaign } = useCampaign();
  const cart = useCart();
  return (
    <section className={styles['page']} aria-labelledby="checkout-title">
      <div className={styles['inner']}>
        {!campaign ? (
          <Skeleton height="30rem" label={s.loading} />
        ) : cartSize(cart) === 0 ? (
          <Empty />
        ) : (
          <Filled campaign={campaign} />
        )}
      </div>
    </section>
  );
}

function Empty() {
  return (
    <div className={styles['empty']}>
      <Scene name="bits/goat" className={styles['goat']} />
      <h1 id="checkout-title">{s.checkout.empty}</h1>
      <p>{s.checkout.emptyBody}</p>
      <Link className={buttonClass({ size: 'lg' })} to="/#pouches">
        {s.checkout.shop}
      </Link>
    </div>
  );
}

function Filled({ campaign }: { campaign: Campaign }) {
  const cart = useCart();
  const toast = useToast();
  const lines = campaign.products.flatMap((product) => {
    const quantity = cart[product.id];
    return quantity ? [{ product, quantity }] : [];
  });
  const total = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const anySoldOut = lines.some((l) => l.product.soldOut);
  const size = cartSize(cart);
  return (
    <>
      <h1 id="checkout-title">{s.checkout.title}</h1>
      <div className={styles['columns']}>
        <div className={styles['cart']}>
          <ul>
            {lines.map(({ product, quantity }) => (
              <li key={product.id} data-sold-out={product.soldOut || undefined}>
                <img src={pouches[product.flavour]} alt="" width={311} height={494} />
                <div>
                  <h2>{product.name}</h2>
                  <p>{product.soldOut ? s.products.soldOut : `${s.products.box}, ${money(product.price)}`}</p>
                </div>
                {product.soldOut ? (
                  <Button tone="paper" onClick={() => setBoxes(product.id, 0)} aria-label={s.checkout.removeNamed(product.name)}>
                    {s.checkout.remove}
                  </Button>
                ) : (
                  <Stepper
                    value={quantity}
                    max={MAX_BOXES_PER_ORDER}
                    onChange={(n) => {
                      if (n > quantity && size >= MAX_BOXES_PER_ORDER) toast(s.products.limit(MAX_BOXES_PER_ORDER));
                      else setBoxes(product.id, n);
                    }}
                    lessLabel={s.products.less(product.name)}
                    moreLabel={s.products.more(product.name)}
                    valueLabel={s.products.quantity(product.name)}
                  />
                )}
              </li>
            ))}
          </ul>
          <p className={styles['total']}>
            {s.checkout.total} <strong>{money(total)}</strong>
          </p>
          <div className={styles['pay']}>
            <h2>{isPretend ? s.pretend.payTitle : s.checkout.payTitle}</h2>
            <p>{isPretend ? s.pretend.payBody : s.checkout.payBody}</p>
          </div>
        </div>
        <DetailsForm total={total} blocked={anySoldOut} items={lines.map((l) => ({ productId: l.product.id, quantity: l.quantity }))} />
      </div>
    </>
  );
}

type Details = Omit<CreateOrderInput, 'items'>;
const FIELDS = ['name', 'phone', 'address', 'pincode', 'city', 'state'] as const;

function DetailsForm({ items, total, blocked }: { items: CreateOrderInput['items']; total: number; blocked: boolean }) {
  const [codes, setCodes] = useState<Record<string, FieldCode>>({});
  const form = useRef<HTMLFormElement>(null);
  /** The same details keep the same key, so a retry can never order twice. */
  const attempt = useRef({ details: '', key: '' });
  const create = useCreateOrder();
  const navigate = useNavigate();

  const read = (): CreateOrderInput => {
    const data = new FormData(form.current ?? undefined);
    return { ...(Object.fromEntries(FIELDS.map((f) => [f, textOf(data, f)])) as unknown as Details), items };
  };
  const show = (found: Record<string, FieldCode>) => {
    setCodes(found);
    const first = FIELDS.find((f) => found[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = read();
    const checked = createOrderSchema.safeParse(input);
    if (!checked.success) return show(fieldCodes(checked.error));
    setCodes({});
    const details = JSON.stringify(input);
    if (attempt.current.details !== details) attempt.current = { details, key: crypto.randomUUID() };
    create.mutate(
      { input, key: attempt.current.key },
      {
        onSuccess: () => {
          clearCart();
          void navigate('/order', { replace: true, state: { justPlaced: true }, viewTransition: true });
        },
        onError: (error) => {
          if (error instanceof ApiError && Object.keys(error.fields).length > 0) show(error.fields);
        },
      },
    );
  };
  /** A field that was wrong is checked again when the visitor leaves it. */
  const recheck = (name: string) => {
    if (!codes[name]) return;
    const checked = createOrderSchema.safeParse(read());
    const code = checked.success ? undefined : fieldCodes(checked.error)[name];
    setCodes((old) => {
      const others = { ...old };
      delete others[name];
      return code ? { ...others, [name]: code } : others;
    });
  };
  const errorOf = (name: (typeof FIELDS)[number]) => codes[name] && s.fields[codes[name]];

  return (
    <form ref={form} className={styles['form']} onSubmit={submit} onBlur={(e) => recheck((e.target as Element).getAttribute('name') ?? '')} noValidate>
      <h2>{s.checkout.details}</h2>
      <TextField label={s.checkout.name} name="name" autoComplete="name" maxLength={60} error={errorOf('name')} />
      <TextField label={s.checkout.phone} name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} hint={s.checkout.phoneHint} error={errorOf('phone')} />
      <TextField label={s.checkout.address} name="address" autoComplete="street-address" maxLength={200} error={errorOf('address')} />
      <div className={styles['pair']}>
        <TextField label={s.checkout.pincode} name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} error={errorOf('pincode')} />
        <TextField label={s.checkout.city} name="city" autoComplete="address-level2" maxLength={60} error={errorOf('city')} />
      </div>
      <SelectField label={s.checkout.state} name="state" autoComplete="address-level1" defaultValue="" error={errorOf('state')}>
        <option value="" disabled>
          {s.checkout.pickState}
        </option>
        {INDIAN_STATES.map((state) => (
          <option key={state}>{state}</option>
        ))}
      </SelectField>
      <p className={styles['problem']} role="alert">
        {blocked ? s.checkout.soldOut : create.error ? problemText(create.error) : ''}
      </p>
      <Button type="submit" size="lg" wide busy={create.isPending} disabled={blocked}>
        {isPretend ? s.pretend.place(money(total)) : s.checkout.place(money(total))}
      </Button>
    </form>
  );
}
