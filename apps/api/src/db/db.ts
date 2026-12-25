import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

export type Row = Record<string, unknown>;

export interface Queryable {
  query<T extends Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** The few database calls the app needs, over a real Postgres or an embedded one. */
export interface Db extends Queryable {
  /** Runs the callback in one transaction, rolled back if it throws. */
  tx<T>(run: (q: Queryable) => Promise<T>): Promise<T>;
  /** Runs a file of several statements. */
  exec(q: Queryable, sql: string): Promise<void>;
  close(): Promise<void>;
}

export function connectPostgres(url: string, onIdleError: (error: Error) => void): Db {
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 10_000,
  });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', onIdleError);
  const on = (client: pg.Pool | pg.PoolClient): Queryable => ({
    query: async <T extends Row>(sql: string, params?: unknown[]) =>
      (await client.query<T>(sql, params)).rows,
  });
  return {
    ...on(pool),
    async tx(run) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const result = await run(on(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch((e: Error) => (broken = e));
        throw error;
      } finally {
        client.release(broken);
      }
    },
    exec: async (q, sql) => void (await q.query(sql)),
    close: () => pool.end(),
  };
}

/** Postgres inside this process. Used for local development and tests only. */
export async function openEmbedded(dataDir?: string): Promise<Db> {
  const lite = await PGlite.create(dataDir ? { dataDir } : {});
  const raw = new WeakMap<Queryable, { exec(sql: string): Promise<unknown> }>();
  return {
    query: async <T extends Row>(sql: string, params?: unknown[]) =>
      (await lite.query<T>(sql, params)).rows,
    tx: (run) =>
      lite.transaction((t) => {
        const q: Queryable = {
          query: async <T extends Row>(sql: string, params?: unknown[]) =>
            (await t.query<T>(sql, params)).rows,
        };
        raw.set(q, t);
        return run(q);
      }),
    exec: async (q, sql) => void (await (raw.get(q) ?? lite).exec(sql)),
    close: () => lite.close(),
  };
}
