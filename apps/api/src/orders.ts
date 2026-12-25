import { createHash, randomInt } from 'node:crypto';
import {
  ApiError,
  DARES_PER_ORDER,
  ORDER_NUMBER_ALPHABET,
  ORDER_NUMBER_LENGTH,
  ORDER_NUMBER_PREFIX,
  ORDER_TRANSITIONS,
  type AdminOrder,
  type Buyer,
  type BuyerDare,
  type CreateOrder,
  type OrderEvent,
  type OrderItem,
  type OrderStatus,
  type Page,
} from '@by/shared';
import type { Db, Queryable } from './db/db.ts';

export const PAGE_SIZE = 25;
const OPEN_ORDERS_PER_PHONE = 5;

export function newOrderNumber(): string {
  let code = '';
  for (let i = 0; i < ORDER_NUMBER_LENGTH; i += 1) {
    code += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  }
  return `${ORDER_NUMBER_PREFIX}-${code}`;
}

const hashOf = (order: CreateOrder): string => {
  const items = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));
  const { name, phone, address, city, state, pincode } = order;
  return createHash('sha256')
    .update(JSON.stringify([items.map((i) => [i.productId, i.quantity]), name, phone, address, city, state, pincode]))
    .digest('hex');
};

/**
 * Places an order and returns its id. Sending the same key again, after a
 * dropped connection or a double tap, returns the first order instead of
 * making a second one.
 */
export async function placeOrder(db: Db, order: CreateOrder, key: string): Promise<{ id: string; created: boolean }> {
  const hash = hashOf(order);
  return db.tx(async (q) => {
    // One order at a time per phone, so the limit below can't be raced past.
    await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [order.phone]);
    const [earlier] = await q.query<{ id: string; request_hash: string }>(
      'SELECT id, request_hash FROM orders WHERE idempotency_key = $1',
      [key],
    );
    if (earlier) {
      if (earlier.request_hash !== hash) throw new ApiError('key_reused');
      return { id: earlier.id, created: false };
    }

    const [open] = await q.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM orders WHERE phone = $1 AND status IN ('reserved', 'paid')",
      [order.phone],
    );
    if ((open?.n ?? 0) >= OPEN_ORDERS_PER_PHONE) throw new ApiError('too_many_orders');

    // Names and prices come from the database, never from the browser.
    const products = await q.query<{ id: string; name: string; price: number; sold_out: boolean }>(
      'SELECT id, name, price, sold_out FROM products WHERE id = ANY($1::text[]) FOR SHARE',
      [order.items.map((i) => i.productId)],
    );
    const lines = order.items.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) throw new ApiError('unknown_product');
      if (product.sold_out) throw new ApiError('sold_out');
      return { ...item, name: product.name, price: product.price };
    });
    const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

    const id = await insertWithFreeNumber(q, { key, hash }, [
      order.name,
      order.phone,
      order.address,
      order.city,
      order.state,
      order.pincode,
      total,
    ]);
    for (const l of lines) {
      await q.query(
        'INSERT INTO order_items (order_id, product_id, name, quantity, price) VALUES ($1, $2, $3, $4, $5)',
        [id, l.productId, l.name, l.quantity, l.price],
      );
    }
    await addEvent(q, id, 'reserved', 'buyer');
    return { id, created: true };
  });
}

async function insertWithFreeNumber(
  q: Queryable,
  { key, hash }: { key: string; hash: string },
  values: unknown[],
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [row] = await q.query<{ id: string }>(
      `INSERT INTO orders (order_number, name, phone, address, city, state, pincode, total, idempotency_key, request_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT DO NOTHING RETURNING id`,
      [newOrderNumber(), ...values, key, hash],
    );
    if (row) return row.id;
    // Either the number was taken, or someone else just used this key.
    const [taken] = await q.query('SELECT 1 FROM orders WHERE idempotency_key = $1', [key]);
    if (taken) throw new ApiError('key_reused');
  }
  throw new Error('No free order number after 5 tries');
}

const addEvent = (q: Queryable, id: string, status: OrderStatus, actor: 'buyer' | 'crew') =>
  q.query('INSERT INTO order_events (order_id, status, actor) VALUES ($1, $2, $3)', [id, status, actor]);

/** The order with this number and phone, or null. Says nothing about which one was wrong. */
export async function findOrder(q: Queryable, orderNumber: string, phone: string): Promise<string | null> {
  const [row] = await q.query<{ id: string }>(
    'SELECT id FROM orders WHERE order_number = $1 AND phone = $2',
    [orderNumber, phone],
  );
  return row?.id ?? null;
}

export async function readBuyer(q: Queryable, id: string): Promise<Buyer | null> {
  const [order] = await q.query<{
    order_number: string;
    status: OrderStatus;
    name: string;
    city: string;
    total: number;
    created_at: Date;
  }>('SELECT order_number, status, name, city, total, created_at FROM orders WHERE id = $1', [id]);
  if (!order) return null;
  const items = await itemsOf(q, [id]);
  const events = await q.query<{ status: OrderStatus; at: Date }>(
    'SELECT status, at FROM order_events WHERE order_id = $1 ORDER BY id',
    [id],
  );
  const dares = await q.query<BuyerDare & Record<string, unknown>>(
    `SELECT id, text, status, became, milestone, stop_id AS "stopId"
     FROM dares WHERE order_id = $1 ORDER BY created_at DESC, id`,
    [id],
  );
  return {
    order: {
      orderNumber: order.order_number,
      status: order.status,
      firstName: firstName(order.name),
      city: order.city,
      total: order.total,
      items: items.get(id) ?? [],
      events: events.map((e): OrderEvent => ({ status: e.status, at: e.at.toISOString() })),
      placedAt: order.created_at.toISOString(),
    },
    dares,
    daresLeft: order.status === 'cancelled' ? 0 : Math.max(0, DARES_PER_ORDER - dares.length),
  };
}

export const firstName = (name: string): string => name.split(' ')[0] ?? name;

async function itemsOf(q: Queryable, ids: string[]): Promise<Map<string, OrderItem[]>> {
  const rows = await q.query<OrderItem & { orderId: string } & Record<string, unknown>>(
    `SELECT i.order_id AS "orderId", i.product_id AS "productId", i.name, i.quantity, i.price
     FROM order_items i JOIN products p ON p.id = i.product_id
     WHERE i.order_id = ANY($1::uuid[]) ORDER BY p.position`,
    [ids],
  );
  const byOrder = new Map<string, OrderItem[]>();
  for (const { orderId, ...item } of rows) byOrder.set(orderId, [...(byOrder.get(orderId) ?? []), item]);
  return byOrder;
}

/** Moves an order along its path. The row lock keeps two changes from crossing. */
export async function moveOrder(db: Db, id: string, to: OrderStatus, actor: 'buyer' | 'crew'): Promise<void> {
  await db.tx(async (q) => {
    const [order] = await q.query<{ status: OrderStatus }>('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    if (!order) throw new ApiError('not_found');
    if (order.status === to) return;
    // Once money has changed hands, only the crew can cancel, so a refund isn't missed.
    if (actor === 'buyer' && order.status !== 'reserved') throw new ApiError('cannot_cancel');
    if (!ORDER_TRANSITIONS[order.status].includes(to)) throw new ApiError('bad_transition');
    await q.query('UPDATE orders SET status = $2 WHERE id = $1', [id, to]);
    // A cancelled order's waiting dare leaves the review queue with it.
    if (to === 'cancelled') {
      await q.query("DELETE FROM dares WHERE order_id = $1 AND status = 'pending'", [id]);
    }
    await addEvent(q, id, to, actor);
  });
}

type OrderRow = Omit<AdminOrder, 'items' | 'placedAt'> & { placedAt: Date } & Record<string, unknown>;
const ORDER_COLUMNS = `id, order_number AS "orderNumber", status, name, phone, address, city, state, pincode,
  total, created_at AS "placedAt"`;

const withItems = async (q: Queryable, rows: OrderRow[]): Promise<AdminOrder[]> => {
  const items = await itemsOf(
    q,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({ ...r, placedAt: r.placedAt.toISOString(), items: items.get(r.id) ?? [] }));
};

export async function readAdminOrder(q: Queryable, id: string): Promise<AdminOrder | null> {
  const rows = await q.query<OrderRow>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [id]);
  return (await withItems(q, rows))[0] ?? null;
}

export async function listOrders(
  q: Queryable,
  filter: { status?: string | undefined; search?: string | undefined; page: number },
): Promise<Page<AdminOrder>> {
  const search = filter.search?.trim() ? `%${filter.search.trim().replace(/[\\%_]/g, '\\$&')}%` : null;
  const where = `WHERE ($1::text IS NULL OR status = $1)
    AND ($2::text IS NULL OR order_number ILIKE $2 OR name ILIKE $2 OR phone LIKE $2)`;
  const params = [filter.status ?? null, search];
  const [counted] = await q.query<{ n: number }>(`SELECT count(*)::int AS n FROM orders ${where}`, params);
  const rows = await q.query<OrderRow>(
    `SELECT ${ORDER_COLUMNS} FROM orders ${where} ORDER BY created_at DESC, id LIMIT $3 OFFSET $4`,
    [...params, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  return { rows: await withItems(q, rows), total: counted?.n ?? 0, page: filter.page, pageSize: PAGE_SIZE };
}

/** Every order, oldest first, in chunks so a long list never sits in memory at once. */
export async function* everyOrder(q: Queryable, chunk = 500): AsyncGenerator<AdminOrder> {
  let after: { at: string; id: string } | null = null;
  for (;;) {
    const rows: (OrderRow & { cursor: string })[] = await q.query<OrderRow & { cursor: string }>(
      `SELECT ${ORDER_COLUMNS}, created_at::text AS cursor FROM orders
       WHERE $1::timestamptz IS NULL OR (created_at, id) > ($1::timestamptz, $2::uuid)
       ORDER BY created_at, id LIMIT $3`,
      [after?.at ?? null, after?.id ?? null, chunk],
    );
    yield* await withItems(q, rows);
    const last = rows.at(-1);
    if (!last || rows.length < chunk) return;
    after = { at: last.cursor, id: last.id };
  }
}
