import { readdir, readFile } from 'node:fs/promises';
import {
  SEED_CURRENT_STOP,
  SEED_DARES,
  SEED_MILESTONES,
  SEED_PRODUCTS,
  SEED_STOPS,
} from '@by/shared';
import type { Db, Queryable } from './db.ts';

const folder = new URL('./migrations/', import.meta.url);
/** Any fixed number: it only has to be the same in every copy of the app. */
const LOCK = 420_100_026;

/** Brings the database up to date. Safe to run from several copies at once. */
export async function migrate(db: Db): Promise<string[]> {
  const files = (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort();
  return db.tx(async (q) => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
    await q.query(
      'CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set((await q.query<{ name: string }>('SELECT name FROM migrations')).map((r) => r.name));
    const added: string[] = [];
    for (const file of files) {
      if (done.has(file)) continue;
      await db.exec(q, await readFile(new URL(file, folder), 'utf8'));
      await q.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
      added.push(file);
    }
    if (added.includes('001_init.sql')) await seed(q);
    return added;
  });
}

async function seed(q: Queryable): Promise<void> {
  for (const [i, s] of SEED_STOPS.entries()) {
    await q.query(
      'INSERT INTO stops (id, position, name, x, y, date, happening) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [s.id, i, s.name, s.x, s.y, s.date, s.happening],
    );
  }
  await q.query('INSERT INTO trip (current_stop_id) VALUES ($1)', [SEED_CURRENT_STOP]);
  for (const m of SEED_MILESTONES) {
    await q.query('INSERT INTO milestones (target, reward) VALUES ($1, $2)', [m.target, m.reward]);
  }
  for (const [i, p] of SEED_PRODUCTS.entries()) {
    await q.query(
      `INSERT INTO products (id, position, flavour, name, tagline, taste, ingredients, contents, price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
      [p.id, i, p.flavour, p.name, p.tagline, p.taste, p.ingredients, JSON.stringify(p.contents), p.price],
    );
  }
  for (const d of SEED_DARES) {
    await q.query(
      `INSERT INTO dares (text, by_name, status, became, milestone, stop_id, art, reviewed_at)
       VALUES ($1, $2, 'approved', $3, $4, $5, $6, now())`,
      [d.text, d.by, d.became, d.milestone, d.stopId, d.art],
    );
  }
}
