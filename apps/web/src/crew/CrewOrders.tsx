import { ORDER_STATUSES, ORDER_TRANSITIONS, type AdminOrder, type OrderStatus } from '@by/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { api, isPretend } from '../api/index.ts';
import { keys } from '../api/queries.ts';
import { dateTime, money, s } from '../strings.ts';
import { problemText } from '../toast.tsx';
import { Button, LinkButton, SelectField, Skeleton, TextField } from '../ui/index.ts';
import styles from './Crew.module.css';
import { Pager } from './Pager.tsx';
import { useCrewAction } from './useCrewAction.ts';

export function CrewOrders() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  // Typing stays quick: the list follows when the browser has a moment.
  const wanted = { search: useDeferredValue(search), status, page };
  const { data, error } = useQuery({
    queryKey: [...keys.crew, 'orders', wanted],
    queryFn: () => api.admin.orders(wanted),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const move = useCrewAction(({ id, to }: { id: string; to: OrderStatus }) => api.admin.setOrderStatus(id, to));
  return (
    <>
      <div className={styles['filters']}>
        <TextField label={s.crew.search} type="search" value={search} maxLength={60} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        <SelectField label={s.crew.status} value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">{s.crew.everyStatus}</option>
          {ORDER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {s.order.status[value]}
            </option>
          ))}
        </SelectField>
      </div>
      {error && <p role="alert">{problemText(error)}</p>}
      {!data && !error && <Skeleton height="20rem" label={s.loading} />}
      {data && (
        <>
          <div className={styles['summary']}>
            <p>{s.crew.total(data.total)}</p>
            {!isPretend && (
              <LinkButton tone="paper" href="/api/admin/orders.csv" download>
                {s.crew.download}
              </LinkButton>
            )}
          </div>
          {data.rows.length === 0 && <p>{s.crew.noOrders}</p>}
          <ul className={styles['rows']}>
            {data.rows.map((order) => (
              <OrderRow key={order.id} order={order} busy={move.isPending && move.variables.id === order.id} onMove={(to) => move.mutate({ id: order.id, to })} />
            ))}
          </ul>
          <Pager {...data} onPage={setPage} />
        </>
      )}
    </>
  );
}

function OrderRow({ order, busy, onMove }: { order: AdminOrder; busy: boolean; onMove: (to: OrderStatus) => void }) {
  return (
    <li className={styles['row']}>
      <div>
        <h2>
          {order.orderNumber} <span className={styles['tag']} data-tone={order.status}>{s.order.status[order.status]}</span>
        </h2>
        <p>
          <time dateTime={order.placedAt}>{dateTime(order.placedAt)}</time>, <strong>{money(order.total)}</strong>
        </p>
        <p>{order.items.map((i) => `${i.name}, ${s.boxes(i.quantity)}`).join('; ')}</p>
      </div>
      <address>
        <strong>{order.name}</strong>
        <a href={`tel:${order.phone}`}>{order.phone}</a>
        <br />
        {order.address}, {order.city}, {order.state} {order.pincode}
      </address>
      <div className={styles['rowActions']}>
        {ORDER_TRANSITIONS[order.status].map((to) => (
          <Button key={to} tone={to === 'cancelled' ? 'quiet' : 'lime'} busy={busy} onClick={() => onMove(to)}>
            {s.crew.moveTo(s.order.status[to])}
          </Button>
        ))}
      </div>
    </li>
  );
}
