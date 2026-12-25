import {
  ApiError,
  DARES_PER_ORDER,
  type AdminDare,
  type OrderStatus,
  type Page,
  type ReviewDare,
} from '@by/shared';
import type { Db, Queryable } from './db/db.ts';
import { firstName, PAGE_SIZE } from './orders.ts';

export async function sendDare(db: Db, orderId: string, text: string): Promise<void> {
  await db.tx(async (q) => {
    // Locking the order makes the two limits hold when requests arrive together.
    const [order] = await q.query<{ status: OrderStatus; name: string }>(
      'SELECT status, name FROM orders WHERE id = $1 FOR UPDATE',
      [orderId],
    );
    if (!order) throw new ApiError('not_verified');
    if (order.status === 'cancelled') throw new ApiError('order_cancelled');
    const earlier = await q.query<{ status: string }>('SELECT status FROM dares WHERE order_id = $1', [orderId]);
    if (earlier.some((d) => d.status === 'pending')) throw new ApiError('dare_pending');
    if (earlier.length >= DARES_PER_ORDER) throw new ApiError('dare_limit');
    await q.query('INSERT INTO dares (order_id, text, by_name) VALUES ($1, $2, $3)', [
      orderId,
      text,
      firstName(order.name),
    ]);
  });
}

type DareRow = Omit<AdminDare, 'createdAt'> & { createdAt: Date } & Record<string, unknown>;
const COLUMNS = `d.id, d.text, d.by_name AS by, d.status, d.became, d.milestone, d.stop_id AS "stopId", d.art,
  d.created_at AS "createdAt", o.order_number AS "orderNumber"`;
const toDare = (row: DareRow): AdminDare => ({ ...row, createdAt: row.createdAt.toISOString() });

export async function listDares(
  q: Queryable,
  filter: { status?: string | undefined; page: number },
): Promise<Page<AdminDare>> {
  const status = filter.status ?? null;
  const [counted] = await q.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM dares WHERE $1::text IS NULL OR status = $1',
    [status],
  );
  const rows = await q.query<DareRow>(
    `SELECT ${COLUMNS} FROM dares d LEFT JOIN orders o ON o.id = d.order_id
     WHERE $1::text IS NULL OR d.status = $1
     ORDER BY d.created_at DESC, d.id LIMIT $2 OFFSET $3`,
    [status, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  return { rows: rows.map(toDare), total: counted?.n ?? 0, page: filter.page, pageSize: PAGE_SIZE };
}

/** Reviews a dare. A decision can be changed later, for example from the wall to an event. */
export async function reviewDare(q: Queryable, id: string, review: ReviewDare): Promise<AdminDare> {
  const milestone = review.decision === 'milestone' ? review.milestone : null;
  const stopId = review.decision === 'event' ? review.stopId : null;
  if (milestone !== null) {
    const [found] = await q.query('SELECT 1 FROM milestones WHERE target = $1', [milestone]);
    if (!found) throw new ApiError('validation', { milestone: 'invalid' });
  }
  if (stopId !== null) {
    const [found] = await q.query('SELECT 1 FROM stops WHERE id = $1', [stopId]);
    if (!found) throw new ApiError('validation', { stopId: 'invalid' });
  }
  const became = milestone !== null ? 'milestone' : stopId !== null ? 'event' : null;
  const [updated] = await q.query<{ id: string }>(
    `UPDATE dares SET status = $2, became = $3, milestone = $4, stop_id = $5, reviewed_at = now()
     WHERE id = $1 RETURNING id`,
    [id, review.decision === 'reject' ? 'rejected' : 'approved', became, milestone, stopId],
  );
  if (!updated) throw new ApiError('not_found');
  const [row] = await q.query<DareRow>(
    `SELECT ${COLUMNS} FROM dares d LEFT JOIN orders o ON o.id = d.order_id WHERE d.id = $1`,
    [id],
  );
  if (!row) throw new ApiError('not_found');
  return toDare(row);
}
