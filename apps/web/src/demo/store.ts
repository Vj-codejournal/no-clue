import {
  SEED_CURRENT_STOP,
  SEED_DARES,
  SEED_MILESTONES,
  SEED_PRODUCTS,
  SEED_STOPS,
  type AdminDare,
  type AdminOrder,
  type OrderEvent,
} from '@by/shared';
import { z } from 'zod';

export interface DemoOrder extends AdminOrder {
  events: OrderEvent[];
}
export interface DemoDare extends AdminDare {
  orderId: string | null;
}

/** Everything the real site keeps in its database. */
export interface DemoState {
  /** Pre-orders from "other people", so the bar has somewhere to be. */
  others: number;
  currentStopId: string;
  stopEdits: Record<string, { date: string; happening: string }>;
  soldOut: string[];
  orders: DemoOrder[];
  dares: DemoDare[];
  buyerOrderId: string | null;
  crew: boolean;
}

export const freshState = (): DemoState => ({
  others: 640,
  currentStopId: SEED_CURRENT_STOP,
  stopEdits: {},
  soldOut: [],
  orders: [],
  dares: SEED_DARES.map((dare, i) => ({
    ...dare,
    id: `seed-${i}`,
    status: 'approved',
    orderNumber: null,
    orderId: null,
    createdAt: '2026-12-20T09:00:00.000Z',
  })),
  buyerOrderId: null,
  crew: false,
});
export const seeds = { milestones: SEED_MILESTONES, stops: SEED_STOPS, products: SEED_PRODUCTS };

// Saved by an older version of this page or cut short: then the demo starts fresh.
const savedShape = z.object({
  others: z.number(),
  currentStopId: z.string(),
  stopEdits: z.record(z.string(), z.object({ date: z.string(), happening: z.string() })),
  soldOut: z.array(z.string()),
  orders: z.array(z.looseObject({ id: z.string(), orderNumber: z.string(), events: z.array(z.unknown()), items: z.array(z.unknown()) })),
  dares: z.array(z.looseObject({ id: z.string(), text: z.string(), status: z.string() })),
  buyerOrderId: z.string().nullable(),
  crew: z.boolean(),
});

let state = freshState();
const listeners = new Set<() => void>();
export const getState = (): DemoState => state;
export const onDemoChange = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

interface Doc {
  get(): Promise<{ exists: boolean; data(): unknown; metadata?: { fromCache?: boolean } }>;
  set(value: object): Promise<void>;
}
const SAVED = 'noklu-demo';
const inThisBrowser: Doc = {
  get: async () => {
    const saved = localStorage.getItem(SAVED);
    return { exists: saved !== null, data: () => JSON.parse(saved ?? 'null') as unknown };
  },
  set: async (value) => localStorage.setItem(SAVED, JSON.stringify(value)),
};
interface Host {
  use(name: 'db'): Promise<{ doc(path: string): Doc } | null>;
  use(name: 'user'): Promise<{ id(): Promise<string> } | null>;
}

let doc: Doc | null = null;
let touched = false;
let saving = false;
let unsaved = false;

export function update(change: (old: DemoState) => DemoState): void {
  state = change(state);
  touched = true;
  for (const tell of listeners) tell();
  void save();
}

/** One write at a time. Changes made meanwhile go out together in the next one. */
async function save(): Promise<void> {
  unsaved = true;
  if (!doc || saving) return;
  saving = true;
  while (unsaved) {
    unsaved = false;
    try {
      await doc.set(JSON.parse(JSON.stringify(state)) as object);
    } catch {
      break; // The demo goes on in memory.
    }
  }
  saving = false;
}

async function onClaude(host: Host): Promise<Doc | null> {
  const [db, user] = await Promise.all([host.use('db'), host.use('user')]);
  return db && user ? db.doc(`data/users/${await user.id()}/noklu-demo`) : null;
}

/**
 * What a visitor did is still there after a reload. On claude.ai it is kept in
 * their own private space, anywhere else in their browser.
 */
async function restore(): Promise<void> {
  const host = (window as unknown as { claude?: Host }).claude;
  const mine = host ? await onClaude(host) : inThisBrowser;
  if (!mine) return;
  const saved = await mine.get();
  // Offline, "nothing saved" may be wrong, so don't write over what could be there.
  if (!saved.exists && saved.metadata?.fromCache) return;
  const checked = saved.exists ? savedShape.safeParse(saved.data()) : null;
  // Someone already using the page keeps what they see.
  if (checked?.success && !touched) {
    state = checked.data as unknown as DemoState;
    for (const tell of listeners) tell();
  }
  doc = mine;
  if (touched) void save();
}
/**
 * Resolves once the saved demo is in, or soon after when there is none. The page
 * waits for it, so the saved numbers don't look like a milestone being crossed.
 */
export const restored = Promise.race([restore().catch(() => {}), new Promise<void>((done) => setTimeout(done, 1_500))]);
