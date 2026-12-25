import type { AdminOrder, Buyer, Campaign, Page } from '@by/shared';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { readConfig } from '../src/config.ts';
import { migrate } from '../src/db/migrate.ts';
import { aPhone, PASSWORD, startApp, type TestApp } from './helpers.ts';

let t: TestApp;
beforeAll(async () => void (t = await startApp()));
afterAll(() => t.stop());

const codeOf = (res: { json: () => unknown }) => (res.json() as { error?: { code: string } }).error?.code;

describe('crew sign-in', () => {
  test.each([
    ['GET', '/api/admin/orders'],
    ['GET', '/api/admin/orders.csv'],
    ['GET', '/api/admin/dares'],
    ['PATCH', '/api/admin/orders/8c1f7a52-3a1c-4b7e-9d0e-0a5f8f6f1b11'],
    ['PATCH', '/api/admin/dares/8c1f7a52-3a1c-4b7e-9d0e-0a5f8f6f1b11'],
    ['PUT', '/api/admin/trip'],
    ['PATCH', '/api/admin/stops/goa'],
    ['PATCH', '/api/admin/products/orange'],
  ] as const)('%s %s is closed to visitors and buyers', async (method, url) => {
    const visitor = t.visitor();
    expect((await visitor.send(method, url, method === 'GET' ? undefined : {})).statusCode).toBe(401);
    const buyer = t.visitor();
    await buyer.order();
    buyer.cookies.set('noklu_crew', buyer.cookies.get('noklu_buyer') ?? '');
    expect((await buyer.send(method, url, method === 'GET' ? undefined : {})).statusCode).toBe(401);
  });

  test('the cookie can not be read by scripts or sent from other sites', async () => {
    const res = await t.visitor().send('POST', '/api/admin/login', { password: PASSWORD });
    expect(res.cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/api/admin' });
  });

  test('wrong passwords run out after 5 tries', async () => {
    const v = t.visitor();
    const codes: (string | undefined)[] = [];
    for (let i = 0; i < 6; i += 1) codes.push(codeOf(await v.send('POST', '/api/admin/login', { password: 'nope' })));
    expect(codes).toEqual([...Array<string>(5).fill('wrong_password'), 'rate_limited']);
  });

  test('signing out removes the cookie', async () => {
    const crew = await t.visitor().signIn();
    expect((await crew.get('/api/admin/session')).json()).toEqual({ signedIn: true });
    await crew.send('DELETE', '/api/admin/session');
    expect((await crew.get('/api/admin/session')).json()).toEqual({ signedIn: false });
  });
});

describe('crew work', () => {
  test('moves the auto, edits a city and marks a flavour sold out', async () => {
    const crew = await t.visitor().signIn();
    expect((await crew.send('PUT', '/api/admin/trip', { currentStopId: 'kota' })).statusCode).toBe(204);
    expect((await crew.send('PUT', '/api/admin/trip', { currentStopId: 'paris' })).statusCode).toBe(404);
    await crew.send('PATCH', '/api/admin/stops/goa', { date: '2027-01-12', happening: 'Beach cricket' });
    await crew.send('PATCH', '/api/admin/products/lychee', { soldOut: true });
    const c = (await t.visitor().get('/api/campaign')).json<Campaign>();
    expect(c.currentStopId).toBe('kota');
    expect(c.stops.find((s) => s.id === 'goa')).toMatchObject({ date: '2027-01-12', happening: 'Beach cricket' });
    expect(c.products.map((p) => p.soldOut)).toEqual([false, false, true]);
  });

  test('an order only moves forward', async () => {
    const { order } = (await t.visitor().order({ name: 'Step Wise' })).json<Buyer>();
    const crew = await t.visitor().signIn();
    const row = (await crew.get(`/api/admin/orders?search=${order.orderNumber}`)).json<Page<AdminOrder>>().rows[0];
    const move = (status: string) => crew.send('PATCH', `/api/admin/orders/${row?.id}`, { status });
    expect(codeOf(await move('delivered'))).toBe('bad_transition');
    for (const status of ['paid', 'shipped', 'delivered']) expect((await move(status)).json()).toMatchObject({ status });
    expect(codeOf(await move('cancelled'))).toBe('bad_transition');
  });

  test('search treats % and _ as plain characters', async () => {
    const crew = await t.visitor().signIn();
    await t.visitor().order({ name: '100% Real_Fan' });
    const find = async (text: string) =>
      (await crew.get(`/api/admin/orders?search=${encodeURIComponent(text)}`)).json<Page<AdminOrder>>().total;
    expect([await find('100%'), await find('%'), await find('l_f'), await find('_')]).toEqual([1, 1, 1, 1]);
    expect((await crew.get('/api/admin/orders?search=%00')).statusCode).toBeLessThan(500);
    expect((await crew.send('PATCH', '/api/admin/products/%00', { soldOut: true })).statusCode).toBe(400);
  });

  test('the spreadsheet holds every order and no live formulas', async () => {
    const phone = aPhone();
    await t.visitor().order({ name: '=HYPERLINK("http://x")', phone, address: '1, "Rose" Villa' });
    const crew = await t.visitor().signIn();
    const total = (await crew.get('/api/admin/orders')).json<Page<AdminOrder>>().total;
    const res = await crew.get('/api/admin/orders.csv');
    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.body.trim().split('\r\n');
    expect(lines).toHaveLength(total + 1);
    const mine = lines.find((l) => l.includes(phone));
    expect(mine).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(mine).toContain(`'+91${phone}`);
    expect(mine).toContain('"1, ""Rose"" Villa"');
  });
});

describe('safety', () => {
  test('a write from another site is refused', async () => {
    const v = t.visitor();
    const res = await v.send('POST', '/api/buyer/cancel', undefined, { origin: 'https://evil.example', host: 'noklu.example' });
    expect([res.statusCode, codeOf(res)]).toEqual([403, 'forbidden']);
  });

  test('order numbers can not be guessed from many addresses', async () => {
    const { order } = (await t.visitor().order()).json<Buyer>();
    const codes: (string | undefined)[] = [];
    for (let i = 0; i < 11; i += 1) {
      const res = await t.visitor().send('POST', '/api/buyer', { orderNumber: order.orderNumber, phone: aPhone() });
      codes.push(codeOf(res));
    }
    expect(codes).toEqual([...Array<string>(10).fill('not_found'), 'rate_limited']);
  });

  test('bad input gets a clear answer, not a server error', async () => {
    const v = t.visitor();
    const broken = await t.app.inject({ method: 'POST', url: '/api/buyer', payload: '{oops', headers: { 'content-type': 'application/json' } });
    const form = await t.app.inject({ method: 'POST', url: '/api/buyer', payload: 'x=1', headers: { 'content-type': 'text/plain' } });
    const huge = await v.send('POST', '/api/buyer', { orderNumber: 'x'.repeat(20_000), phone: '1' });
    const lost = await v.get('/api/nothing');
    expect([broken.statusCode, form.statusCode, huge.statusCode, lost.statusCode]).toEqual([400, 400, 413, 404]);
  });

  test('pages come with a strict content policy', async () => {
    const res = await t.visitor().get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).not.toContain('unsafe');
  });

  test('starting twice changes nothing', async () => {
    expect(await migrate(t.db)).toEqual([]);
  });

  test('production refuses to start without its secrets', () => {
    expect(() => readConfig({ NODE_ENV: 'production' })).toThrow('DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET');
    expect(() => readConfig({ ADMIN_PASSWORD: 'short' })).toThrow('at least 12');
    expect(readConfig({ PORT: '', NODE_ENV: 'test' }).port).toBe(8787);
  });
});
