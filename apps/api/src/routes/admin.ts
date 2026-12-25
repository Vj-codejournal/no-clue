import { Readable } from 'node:stream';
import {
  adminLoginSchema,
  ApiError,
  listQuerySchema,
  reviewDareSchema,
  setTripSchema,
  slugSchema,
  updateOrderStatusSchema,
  updateProductSchema,
  updateStopSchema,
} from '@by/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { listDares, reviewDare } from '../dares.ts';
import { csvLine } from '../lib/csv.ts';
import { createSessions, sameSecret } from '../lib/sessions.ts';
import { everyOrder, listOrders, moveOrder, readAdminOrder } from '../orders.ts';
import type { RouteOptions } from './public.ts';

const COOKIE = 'noklu_crew';
const MINUTE = 60_000;
const uuidParams = z.object({ id: z.uuid('invalid') });
const slugParams = z.object({ id: slugSchema });

export async function adminRoutes(app: FastifyInstance, { config, db, campaign }: RouteOptions): Promise<void> {
  // The password is part of the key, so changing it signs everyone out.
  const sessions = createSessions(`${config.sessionSecret}\n${config.adminPassword}`, 'crew', 12 * 60 * 60);
  const cookieOptions = {
    path: '/api/admin',
    httpOnly: true,
    sameSite: 'strict',
    secure: config.production,
  } as const;

  app.post(
    '/login',
    { config: { rateLimit: { max: 5, timeWindow: 15 * MINUTE } } },
    async (req, reply) => {
      const { password } = adminLoginSchema.parse(req.body);
      if (!sameSecret(password, config.adminPassword)) throw new ApiError('wrong_password');
      return reply
        .setCookie(COOKIE, sessions.issue('crew'), { ...cookieOptions, maxAge: sessions.maxAgeSeconds })
        .code(204)
        .send();
    },
  );

  app.get('/session', async (req) => ({ signedIn: sessions.read(req.cookies[COOKIE]) !== null }));

  app.delete('/session', async (_req, reply) => reply.clearCookie(COOKIE, cookieOptions).code(204).send());

  // Everything registered in here needs the crew cookie.
  await app.register(async (crew) => {
    crew.addHook('onRequest', async (req) => {
      if (!sessions.read(req.cookies[COOKIE])) throw new ApiError('not_signed_in');
    });

    crew.get('/orders', async (req) => listOrders(db, listQuerySchema.parse(req.query)));

    crew.patch('/orders/:id', async (req) => {
      const { id } = uuidParams.parse(req.params);
      const { status } = updateOrderStatusSchema.parse(req.body);
      await moveOrder(db, id, status, 'crew');
      campaign.changed();
      const order = await readAdminOrder(db, id);
      if (!order) throw new ApiError('not_found');
      return order;
    });

    crew.get('/orders.csv', async (_req, reply) => {
      async function* lines() {
        // The mark at the start makes Excel read the file as UTF-8.
        yield `\uFEFF${csvLine(['Order', 'Status', 'Placed', 'Name', 'Phone', 'Address', 'City', 'State', 'PIN', 'Boxes', 'Total (INR)'])}`;
        for await (const o of everyOrder(db)) {
          const boxes = o.items.map((i) => `${i.quantity} x ${i.name}`).join('; ');
          yield csvLine([o.orderNumber, o.status, o.placedAt, o.name, o.phone, o.address, o.city, o.state, o.pincode, boxes, o.total]);
        }
      }
      return reply
        .type('text/csv; charset=utf-8')
        .header('content-disposition', 'attachment; filename="noklu-orders.csv"')
        .send(Readable.from(lines()));
    });

    crew.get('/dares', async (req) => listDares(db, listQuerySchema.parse(req.query)));

    crew.patch('/dares/:id', async (req) => {
      const { id } = uuidParams.parse(req.params);
      const dare = await reviewDare(db, id, reviewDareSchema.parse(req.body));
      campaign.changed();
      return dare;
    });

    crew.put('/trip', async (req, reply) => {
      const { currentStopId } = setTripSchema.parse(req.body);
      const moved = await db.query(
        `UPDATE trip SET current_stop_id = s.id, updated_at = now()
         FROM stops s WHERE s.id = $1 RETURNING trip.current_stop_id`,
        [currentStopId],
      );
      if (moved.length === 0) throw new ApiError('not_found');
      campaign.changed();
      return reply.code(204).send();
    });

    crew.patch('/stops/:id', async (req, reply) => {
      const { id } = slugParams.parse(req.params);
      const { date, happening } = updateStopSchema.parse(req.body);
      const changed = await db.query('UPDATE stops SET date = $2, happening = $3 WHERE id = $1 RETURNING id', [
        id,
        date,
        happening,
      ]);
      if (changed.length === 0) throw new ApiError('not_found');
      campaign.changed();
      return reply.code(204).send();
    });

    crew.patch('/products/:id', async (req, reply) => {
      const { id } = slugParams.parse(req.params);
      const { soldOut } = updateProductSchema.parse(req.body);
      const changed = await db.query('UPDATE products SET sold_out = $2 WHERE id = $1 RETURNING id', [id, soldOut]);
      if (changed.length === 0) throw new ApiError('not_found');
      campaign.changed();
      return reply.code(204).send();
    });
  });
}
