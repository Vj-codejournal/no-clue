import type { Campaign, Flavour } from '@by/shared';
import type { Db, Queryable } from './db/db.ts';

export interface CampaignStore {
  read(): Promise<Campaign>;
  /** Call after a write, so the next read is fresh. */
  changed(): void;
}

/**
 * Everybody on the site asks for this every few seconds, so one answer is
 * shared for a second instead of running six queries per visitor.
 */
export function createCampaignStore(db: Db, startingPreorders: number, shareForMs = 1_000): CampaignStore {
  let shared: { at: number; value: Promise<Campaign> } | null = null;
  return {
    read() {
      const now = Date.now();
      if (!shared || now - shared.at >= shareForMs) {
        const entry = { at: now, value: load(db, startingPreorders) };
        shared = entry;
        // A failed read must not be handed to the next visitor.
        entry.value.catch(() => {
          if (shared === entry) shared = null;
        });
      }
      return shared.value;
    },
    changed() {
      shared = null;
    },
  };
}

type DareRow = {
  id: string;
  text: string;
  by: string;
  became: 'milestone' | 'event' | null;
  milestone: number | null;
  stopId: string | null;
  art: string | null;
};

async function load(db: Queryable, startingPreorders: number): Promise<Campaign> {
  const [counted, trip, milestones, stops, products, dares] = await Promise.all([
    db.query<{ n: number }>("SELECT count(*)::int AS n FROM orders WHERE status <> 'cancelled'"),
    db.query<{ id: string }>('SELECT current_stop_id AS id FROM trip'),
    db.query<{ target: number; reward: string }>('SELECT target, reward FROM milestones ORDER BY target'),
    db.query<{ id: string; name: string; x: number; y: number; date: string; happening: string }>(
      "SELECT id, name, x, y, to_char(date, 'YYYY-MM-DD') AS date, happening FROM stops ORDER BY position",
    ),
    db.query<{
      id: string;
      flavour: Flavour;
      name: string;
      tagline: string;
      taste: string;
      ingredients: string;
      contents: { flavour: Flavour; count: number }[];
      price: number;
      soldOut: boolean;
    }>(
      `SELECT id, flavour, name, tagline, taste, ingredients, contents, price, sold_out AS "soldOut"
       FROM products ORDER BY position`,
    ),
    db.query<DareRow>(
      `SELECT id, text, by_name AS by, became, milestone, stop_id AS "stopId", art
       FROM dares WHERE status = 'approved'
       ORDER BY (became IS NULL), reviewed_at DESC, id LIMIT 60`,
    ),
  ]);
  const dareFor = (match: (d: DareRow) => boolean) => dares.find(match)?.text ?? null;
  return {
    preorders: startingPreorders + (counted[0]?.n ?? 0),
    currentStopId: trip[0]?.id ?? '',
    milestones: milestones.map((m) => ({ ...m, dare: dareFor((d) => d.milestone === m.target) })),
    stops: stops.map((s) => ({ ...s, dare: dareFor((d) => d.stopId === s.id) })),
    products,
    dares,
  };
}
