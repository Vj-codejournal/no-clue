import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ApiError, createDareSchema, createOrderSchema, verifySchema, type Buyer } from '@by/shared';
import { z } from 'zod';
import type { CampaignStore } from '../campaign.ts';
import type { Config } from '../config.ts';
import { sendDare } from '../dares.ts';
import type { Db } from '../db/db.ts';
import { createSessions } from '../lib/sessions.ts';
import { findOrder, moveOrder, placeOrder, readBuyer } from '../orders.ts';

export interface RouteOptions {
  config: Config;
  db: Db;
  campaign: CampaignStore;
}

const COOKIE = 'noklu_buyer';
const MINUTE = 60_000;
const keySchema = z.uuid();
/** Enough for a crowd on one mobile network, too few to flood the site. */
const perAddress = { config: { rateLimit: { max: 60, timeWindow: 10 * MINUTE } } };

export async function publicRoutes(app: FastifyInstance, { config, db, campaign }: RouteOptions): Promise<void> {
  const sessions = createSessions(config.sessionSecret, 'buyer', 24 * 60 * 60);
  const cookieOptions = {
    path: '/api',
    httpOnly: true,
    sameSite: 'strict',
    secure: config.production,
  } as const;

  /** The buyer's order id from the signed cookie. */
  const orderIdOf = (req: FastifyRequest): string => {
    const id = sessions.read(req.cookies[COOKIE]);
    if (!id) throw new ApiError('not_verified');
    return id;
  };
  const buyerOf = async (id: string): Promise<Buyer> => {
    const buyer = await readBuyer(db, id);
    if (!buyer) throw new ApiError('not_verified');
    return buyer;
  };
  const remember = (reply: FastifyReply, id: string) =>
    reply.setCookie(COOKIE, sessions.issue(id), { ...cookieOptions, maxAge: sessions.maxAgeSeconds });

  app.get('/health', async () => {
    await db.query('SELECT 1');
    return { ok: true };
  });

  app.get('/campaign', () => campaign.read());

  app.post(
    '/orders',
    perAddress,
    async (req, reply) => {
      const key = keySchema.safeParse(req.headers['idempotency-key']);
      if (!key.success) throw new ApiError('validation', { 'idempotency-key': 'invalid' });
      const { id, created } = await placeOrder(db, createOrderSchema.parse(req.body), key.data);
      if (created) campaign.changed();
      remember(reply, id);
      return reply.code(created ? 201 : 200).send(await buyerOf(id));
    },
  );

  // An order number and phone act as a password, so guessing is limited twice:
  // per visitor, and per order number for guesses spread over many addresses.
  const guesses = app.createRateLimit({
    max: 10,
    timeWindow: 60 * MINUTE,
    keyGenerator: (req) => `order:${verifySchema.safeParse(req.body).data?.orderNumber ?? 'none'}`,
  });
  app.post(
    '/buyer',
    perAddress,
    async (req, reply) => {
      const { orderNumber, phone } = verifySchema.parse(req.body);
      const limit = await guesses(req);
      if (!limit.isAllowed && limit.isExceeded) throw new ApiError('rate_limited');
      const id = await findOrder(db, orderNumber, phone);
      if (!id) throw new ApiError('not_found');
      remember(reply, id);
      return buyerOf(id);
    },
  );

  // Not signed in is a normal answer here, so it is null and not an error.
  app.get('/buyer', async (req, reply) => {
    const id = sessions.read(req.cookies[COOKIE]);
    return reply.send({ buyer: id ? await readBuyer(db, id) : null });
  });

  app.delete('/buyer', async (_req, reply) => reply.clearCookie(COOKIE, cookieOptions).code(204).send());

  app.post('/buyer/cancel', async (req) => {
    const id = orderIdOf(req);
    await moveOrder(db, id, 'cancelled', 'buyer');
    campaign.changed();
    return buyerOf(id);
  });

  app.post(
    '/buyer/dares',
    perAddress,
    async (req, reply) => {
      const id = orderIdOf(req);
      const { text } = createDareSchema.parse(req.body);
      await sendDare(db, id, text);
      return reply.code(201).send(await buyerOf(id));
    },
  );
}
