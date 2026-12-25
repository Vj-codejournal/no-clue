import { randomUUID } from 'node:crypto';
import type { CreateOrderInput } from '@by/shared';
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import pg from 'pg';
import { buildApp } from '../src/app.ts';
import type { Config } from '../src/config.ts';
import { connectPostgres, openEmbedded, type Db } from '../src/db/db.ts';
import { migrate } from '../src/db/migrate.ts';

export const PASSWORD = 'correct horse battery';

const baseConfig: Config = {
  production: false,
  host: '127.0.0.1',
  port: 0,
  databaseUrl: null,
    dataDir: null,
  adminPassword: PASSWORD,
  adminPasswordGenerated: false,
  sessionSecret: 'a test secret that is long enough to use',
  startingPreorders: 0,
  trustProxy: 1,
  logLevel: 'silent',
};

/** An empty database: embedded, or a throwaway one on TEST_DATABASE_URL when that is set. */
async function emptyDatabase(): Promise<{ db: Db; drop: () => Promise<void> }> {
  const url = process.env['TEST_DATABASE_URL'];
  if (!url) {
    const db = await openEmbedded();
    return { db, drop: () => db.close() };
  }
  const name = `noklu_test_${randomUUID().replaceAll('-', '')}`;
  const run = async (sql: string) => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query(sql);
    await client.end();
  };
  await run(`CREATE DATABASE ${name}`);
  const own = new URL(url);
  own.pathname = `/${name}`;
  const db = connectPostgres(own.href, () => {});
  return {
    db,
    drop: async () => {
      await db.close();
      await run(`DROP DATABASE ${name}`);
    },
  };
}

export interface TestApp {
  app: FastifyInstance;
  db: Db;
  visitor: () => Visitor;
  stop: () => Promise<void>;
}

export async function startApp(config: Partial<Config> = {}, webRoot: string | null = null): Promise<TestApp> {
  const { db, drop } = await emptyDatabase();
  await migrate(db);
  const app = await buildApp({ config: { ...baseConfig, ...config }, db, webRoot });
  await app.ready();
  return {
    app,
    db,
    visitor: () => new Visitor(app),
    stop: async () => {
      await app.close();
      await drop();
    },
  };
}

let lastAddress = 0;

/** One browser: it keeps cookies and has its own address, so rate limits don't mix. */
export class Visitor {
  readonly app: FastifyInstance;
  readonly address: string;
  cookies = new Map<string, string>();

  constructor(app: FastifyInstance) {
    this.app = app;
    lastAddress += 1;
    this.address = `10.0.${Math.floor(lastAddress / 250)}.${(lastAddress % 250) + 1}`;
  }

  async send(method: InjectOptions['method'], url: string, body?: unknown, headers: Record<string, string> = {}): Promise<LightMyRequestResponse> {
    const res = await this.app.inject({
      method: method ?? 'GET',
      url,
      headers: { 'x-forwarded-for': this.address, ...headers },
      cookies: Object.fromEntries(this.cookies),
      ...(body !== undefined && { payload: body as object }),
    });
    for (const c of res.cookies) {
      if (c.value) this.cookies.set(c.name, c.value);
      else this.cookies.delete(c.name);
    }
    return res;
  }

  get(url: string) {
    return this.send('GET', url);
  }
  order(input: Partial<CreateOrderInput> = {}, key: string = randomUUID()) {
    return this.send('POST', '/api/orders', { ...anOrder(), ...input }, { 'idempotency-key': key });
  }
  async signIn(): Promise<this> {
    const res = await this.send('POST', '/api/admin/login', { password: PASSWORD });
    if (res.statusCode !== 204) throw new Error(`Sign-in failed: ${res.body}`);
    return this;
  }
}

let lastPhone = 9_000_000_000;
export const aPhone = (): string => String((lastPhone += 1));

export const anOrder = (): CreateOrderInput => ({
  items: [{ productId: 'orange', quantity: 1 }],
  name: 'Asha Rao',
  phone: aPhone(),
  address: '12 MG Road',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '411001',
});
