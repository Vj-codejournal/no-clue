import type { AdminDare, Buyer, Campaign, Page } from '@by/shared';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, type TestApp } from './helpers.ts';

let t: TestApp;
beforeAll(async () => void (t = await startApp()));
afterAll(() => t.stop());

const campaign = async () => (await t.visitor().get('/api/campaign')).json<Campaign>();
const codeOf = (res: { json: () => unknown }) => (res.json() as { error?: { code: string } }).error?.code;

test('only a buyer can send a dare', async () => {
  const res = await t.visitor().send('POST', '/api/buyer/dares', { text: 'Dance on the roof' });
  expect([res.statusCode, codeOf(res)]).toEqual([401, 'not_verified']);
});

test('a dare waits for review, then becomes an event at a city', async () => {
  const v = t.visitor();
  await v.order({ name: 'Kabir Shah' });
  const sent = await v.send('POST', '/api/buyer/dares', { text: '  Fly a kite\nfrom the auto roof ' });
  expect(sent.statusCode).toBe(201);
  expect(sent.json<Buyer>().dares).toMatchObject([{ text: 'Fly a kite from the auto roof', status: 'pending' }]);
  expect((await campaign()).dares.map((d) => d.text)).not.toContain('Fly a kite from the auto roof');

  const crew = await t.visitor().signIn();
  const queue = (await crew.get('/api/admin/dares?status=pending')).json<Page<AdminDare>>();
  const id = queue.rows[0]?.id;
  const reviewed = await crew.send('PATCH', `/api/admin/dares/${id}`, { decision: 'event', stopId: 'ahmedabad' });
  expect(reviewed.json<AdminDare>()).toMatchObject({ status: 'approved', became: 'event', stopId: 'ahmedabad' });

  const c = await campaign();
  expect(c.dares.find((d) => d.id === id)).toMatchObject({ by: 'Kabir', became: 'event' });
  expect(c.stops.find((s) => s.id === 'ahmedabad')?.dare).toBe('Fly a kite from the auto roof');
  expect((await v.get('/api/buyer')).json<{ buyer: Buyer }>().buyer.dares[0]).toMatchObject({ status: 'approved', became: 'event' });

  // A changed mind: the same dare moves from an event to a milestone.
  await crew.send('PATCH', `/api/admin/dares/${id}`, { decision: 'milestone', milestone: 2500 });
  const later = await campaign();
  expect(later.milestones.find((m) => m.target === 2500)?.dare).toBe('Fly a kite from the auto roof');
  expect(later.stops.find((s) => s.id === 'ahmedabad')?.dare).toBeNull();
});

test('80 characters fit and 81 do not, counted as a person counts them', async () => {
  const v = t.visitor();
  await v.order();
  const tooLong = await v.send('POST', '/api/buyer/dares', { text: 'x'.repeat(81) });
  expect(tooLong.json()).toEqual({ error: { code: 'validation', fields: { text: 'too_long' } } });
  const flags = '👨‍👩‍👧'.repeat(40) + 'क्षि'.repeat(40);
  const fits = await v.send('POST', '/api/buyer/dares', { text: flags });
  expect([fits.statusCode, fits.json<Buyer>().dares[0]?.text]).toEqual([201, flags]);
});

test('one waits at a time and three is the limit, also when sent together', async () => {
  const v = t.visitor();
  await v.order();
  const crew = await t.visitor().signIn();
  const together = await Promise.all(['a', 'b', 'c'].map((text) => v.send('POST', '/api/buyer/dares', { text })));
  expect(together.map((r) => r.statusCode).sort()).toEqual([201, 409, 409]);
  for (let left = 2; left >= 0; left -= 1) {
    const mine = (await v.get('/api/buyer')).json<{ buyer: Buyer }>().buyer;
    expect(mine.daresLeft).toBe(left);
    const waiting = mine.dares.find((d) => d.status === 'pending');
    await crew.send('PATCH', `/api/admin/dares/${waiting?.id}`, { decision: 'reject' });
    const next = await v.send('POST', '/api/buyer/dares', { text: 'again' });
    if (left > 0) expect(next.statusCode).toBe(201);
    else expect(codeOf(next)).toBe('dare_limit');
  }
});

test('cancelling the order removes its waiting dare from the queue', async () => {
  const v = t.visitor();
  await v.order();
  await v.send('POST', '/api/buyer/dares', { text: 'Race a camel' });
  await v.send('POST', '/api/buyer/cancel');
  const crew = await t.visitor().signIn();
  const queue = (await crew.get('/api/admin/dares?status=pending')).json<Page<AdminDare>>();
  expect(queue.rows.map((d) => d.text)).not.toContain('Race a camel');
  expect(codeOf(await v.send('POST', '/api/buyer/dares', { text: 'x' }))).toBe('order_cancelled');
});

test('a dare cannot become part of something that does not exist', async () => {
  const v = t.visitor();
  await v.order();
  const { dares } = (await v.send('POST', '/api/buyer/dares', { text: 'Go to the moon' })).json<Buyer>();
  const crew = await t.visitor().signIn();
  const url = `/api/admin/dares/${dares[0]?.id}`;
  expect((await crew.send('PATCH', url, { decision: 'event', stopId: 'moon' })).statusCode).toBe(400);
  expect((await crew.send('PATCH', url, { decision: 'milestone', milestone: 7 })).statusCode).toBe(400);
});
