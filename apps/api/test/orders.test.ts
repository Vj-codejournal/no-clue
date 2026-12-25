import { randomUUID } from 'node:crypto';
import type { Buyer, Campaign } from '@by/shared';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { anOrder, aPhone, startApp, type TestApp } from './helpers.ts';

let t: TestApp;
beforeAll(async () => void (t = await startApp({ startingPreorders: 98 })));
afterAll(() => t.stop());

const preorders = async () => (await t.visitor().get('/api/campaign')).json<Campaign>().preorders;

describe('campaign', () => {
  test('serves the brief: 16 cities, 6 milestones, 3 flavours at 420 rupees', async () => {
    const c = (await t.visitor().get('/api/campaign')).json<Campaign>();
    expect(c.stops.map((s) => s.name)).toEqual([
      'Jammu', 'Dharamshala', 'Amritsar', 'Delhi', 'Jaipur', 'Kota', 'Ahmedabad', 'Vadodara', 'Mumbai', 'Pune',
      'Goa', 'Bangalore', 'Pondicherry', 'Kochi', 'Thiruvananthapuram', 'Kanyakumari',
    ]);
    expect(c.stops[0]?.date).toBe('2026-12-12');
    expect(c.milestones.map((m) => m.target)).toEqual([100, 250, 500, 1000, 2500, 5000]);
    expect(c.milestones.every((m) => m.reward.split(/\s+/).length < 4)).toBe(true);
    expect(c.products.map((p) => [p.name, p.price])).toEqual([['Orange', 420], ['Black Currant', 420], ['Lychee', 420]]);
    expect(c.products.every((p) => p.contents.reduce((n, x) => n + x.count, 0) === 6)).toBe(true);
    expect(c.stops.find((s) => s.id === 'mumbai')?.dare).toBe('Hand out pouches at Marine Drive at sunrise');
    expect(c.milestones.find((m) => m.target === 1000)?.dare).toBe('Name the auto after the 1,000th buyer');
  });
});

describe('placing an order', () => {
  test('stores it, prices it on the server, moves the counter and unlocks the buyer', async () => {
    const before = await preorders();
    const v = t.visitor();
    const res = await v.order({
      items: [{ productId: 'orange', quantity: 2 }, { productId: 'lychee', quantity: 1 }],
      name: '  Asha   Rao ',
    });
    expect(res.statusCode).toBe(201);
    const buyer = res.json<Buyer>();
    expect(buyer.order).toMatchObject({ status: 'reserved', firstName: 'Asha', total: 1260, city: 'Pune' });
    expect(buyer.order.orderNumber).toMatch(/^NK-[2-9A-HJKMNP-TV-Z]{6}$/);
    expect(buyer.order.events.map((e) => e.status)).toEqual(['reserved']);
    expect(await preorders()).toBe(before + 1);
    expect((await v.get('/api/buyer')).json()).toMatchObject({ buyer: { order: { orderNumber: buyer.order.orderNumber } } });
  });

  test('a price sent by the browser is refused', async () => {
    const res = await t.visitor().order({ items: [{ productId: 'orange', quantity: 1, price: 1 } as never] });
    expect(res.statusCode).toBe(400);
  });

  test('sending the same key again returns the first order', async () => {
    const v = t.visitor();
    const input = anOrder();
    const key = randomUUID();
    const first = await v.order(input, key);
    const before = await preorders();
    const again = await v.order(input, key);
    expect([first.statusCode, again.statusCode]).toEqual([201, 200]);
    expect(again.json<Buyer>().order.orderNumber).toBe(first.json<Buyer>().order.orderNumber);
    expect(await preorders()).toBe(before);
    const changed = await v.order({ ...input, city: 'Nashik' }, key);
    expect([changed.statusCode, changed.json()]).toEqual([409, { error: { code: 'key_reused' } }]);
  });

  test('a double tap makes one order', async () => {
    const v = t.visitor();
    const input = anOrder();
    const key = randomUUID();
    const results = await Promise.all([v.order(input, key), v.order(input, key), v.order(input, key)]);
    expect(new Set(results.map((r) => r.json<Buyer>().order.orderNumber)).size).toBe(1);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 200, 201]);
  });

  test('one key used at once for two different people never fails with a server error', async () => {
    const key = randomUUID();
    const results = await Promise.all([t.visitor().order(anOrder(), key), t.visitor().order(anOrder(), key)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
  });

  test('names every field that needs fixing', async () => {
    const res = await t.visitor().order({ name: ' ', phone: '12345', pincode: '011001', state: 'Atlantis' as never, city: '' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: {
        code: 'validation',
        fields: { name: 'required', phone: 'bad_phone', pincode: 'bad_pincode', state: 'bad_state', city: 'required' },
      },
    });
  });

  test('refuses sold-out and unknown flavours, and more than 10 boxes', async () => {
    const crew = await t.visitor().signIn();
    await crew.send('PATCH', '/api/admin/products/lychee', { soldOut: true });
    const soldOut = await t.visitor().order({ items: [{ productId: 'lychee', quantity: 1 }] });
    await crew.send('PATCH', '/api/admin/products/lychee', { soldOut: false });
    expect([soldOut.statusCode, soldOut.json()]).toEqual([409, { error: { code: 'sold_out' } }]);
    const unknown = await t.visitor().order({ items: [{ productId: 'mango', quantity: 1 }] });
    expect(unknown.json()).toEqual({ error: { code: 'unknown_product' } });
    const many = await t.visitor().order({
      items: [{ productId: 'orange', quantity: 6 }, { productId: 'lychee', quantity: 5 }],
    });
    expect(many.json()).toEqual({ error: { code: 'validation', fields: { items: 'too_many' } } });
  });

  test('stops at 5 open orders for one phone, also when they arrive together', async () => {
    const phone = aPhone();
    const results = await Promise.all(Array.from({ length: 7 }, () => t.visitor().order({ phone })));
    expect(results.filter((r) => r.statusCode === 201)).toHaveLength(5);
    expect(results.filter((r) => r.json<{ error?: { code: string } }>().error?.code === 'too_many_orders')).toHaveLength(2);
  });
});

describe('finding and cancelling an order', () => {
  test('needs both the number and the phone, however they are typed', async () => {
    const phone = aPhone();
    const { order } = (await t.visitor().order({ phone })).json<Buyer>();
    const v = t.visitor();
    const wrong = await v.send('POST', '/api/buyer', { orderNumber: order.orderNumber, phone: aPhone() });
    expect([wrong.statusCode, wrong.json()]).toEqual([404, { error: { code: 'not_found' } }]);
    expect(v.cookies.size).toBe(0);
    const typed = order.orderNumber.toLowerCase().replace('-', ' ');
    const right = await v.send('POST', '/api/buyer', { orderNumber: typed, phone: `+91 ${phone.slice(0, 5)}-${phone.slice(5)}` });
    expect(right.json<Buyer>().order.orderNumber).toBe(order.orderNumber);
    expect(right.body).not.toContain('MG Road');
    expect(right.body).not.toContain(phone);
  });

  test('cancelling takes it off the counter; a paid order needs the crew', async () => {
    const v = t.visitor();
    await v.order();
    const before = await preorders();
    const res = await v.send('POST', '/api/buyer/cancel');
    expect(res.json<Buyer>().order).toMatchObject({ status: 'cancelled' });
    expect(res.json<Buyer>().order.events.map((e) => e.status)).toEqual(['reserved', 'cancelled']);
    expect(await preorders()).toBe(before - 1);

    const paid = t.visitor();
    const { order } = (await paid.order()).json<Buyer>();
    const crew = await t.visitor().signIn();
    const found = (await crew.get(`/api/admin/orders?search=${order.orderNumber}`)).json<{ rows: { id: string }[] }>();
    await crew.send('PATCH', `/api/admin/orders/${found.rows[0]?.id}`, { status: 'paid' });
    expect((await paid.send('POST', '/api/buyer/cancel')).json()).toEqual({ error: { code: 'cannot_cancel' } });
  });

  test('without a verified order there is nothing to see or cancel', async () => {
    const v = t.visitor();
    expect((await v.get('/api/buyer')).json()).toEqual({ buyer: null });
    expect((await v.send('POST', '/api/buyer/cancel')).statusCode).toBe(401);
  });
});
