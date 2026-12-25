import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, type TestApp } from './helpers.ts';

let t: TestApp;
let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'noklu-web-'));
  await mkdir(join(folder, 'assets'));
  await writeFile(join(folder, 'index.html'), '<!doctype html><title>NoKlu</title><h1>Home</h1>');
  await writeFile(join(folder, 'shell.html'), '<!doctype html><title>NoKlu</title>');
  await writeFile(join(folder, 'assets', 'goat-abc123.webp'), 'picture');
  t = await startApp({}, folder);
});
afterAll(async () => {
  await t.stop();
  await rm(folder, { recursive: true });
});

const page = (url: string) => t.visitor().send('GET', url, undefined, { accept: 'text/html' });

test('every page address opens the website', async () => {
  for (const url of ['/', '/checkout', '/order', '/crew', '/no-such-page']) {
    const res = await page(url);
    expect([url, res.statusCode, res.headers['cache-control']]).toEqual([url, 200, 'no-cache']);
  }
});

test('only the home address gets the home page that was written at build time', async () => {
  expect((await page('/')).body).toContain('Home');
  for (const url of ['/checkout', '/no-such-page']) expect((await page(url)).body).not.toContain('Home');
});

test('a missing file or API address is not answered with the website', async () => {
  expect((await t.visitor().get('/assets/gone.webp')).statusCode).toBe(404);
  expect((await page('/api/nothing')).json()).toEqual({ error: { code: 'not_found' } });
});

test('pictures are kept for good and never count towards the request limit', async () => {
  const v = t.visitor();
  const statuses = new Set<number>();
  for (let i = 0; i < 1_300; i += 1) statuses.add((await v.get('/assets/goat-abc123.webp')).statusCode);
  expect([...statuses]).toEqual([200]);
  const res = await v.get('/assets/goat-abc123.webp');
  expect(res.headers['cache-control']).toContain('immutable');
  expect((await v.get('/api/campaign')).statusCode).toBe(200);
});
