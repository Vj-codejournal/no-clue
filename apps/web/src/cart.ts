import { MAX_BOXES_PER_ORDER } from '@by/shared';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

/** What the visitor picked, kept on this device until they order. */
export type Cart = Readonly<Record<string, number>>;

const KEY = 'noklu-cart';
const saved = z.record(z.string(), z.int().min(1).max(MAX_BOXES_PER_ORDER));

function load(): Cart {
  // Storage can be switched off, and what's in it can be from an older version.
  try {
    const cart = saved.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
    return cartSize(cart) <= MAX_BOXES_PER_ORDER ? cart : {};
  } catch {
    return {};
  }
}

let cart: Cart = load();
const listeners = new Set<() => void>();

function change(next: Cart): void {
  cart = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The cart still works for this visit.
  }
  for (const tell of listeners) tell();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
// Another tab changed the cart.
if (!import.meta.env.SSR) {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    cart = load();
    for (const tell of listeners) tell();
  });
}

export function cartSize(of: Cart): number {
  return Object.values(of).reduce((sum, n) => sum + n, 0);
}

const EMPTY: Cart = {};
/** The page that was written at build time has an empty cart. The visitor's own follows right after. */
export const useCart = (): Cart => useSyncExternalStore(subscribe, () => cart, () => EMPTY);

/** Sets how many boxes of one flavour. 0 takes it out; the order limit is kept. */
export function setBoxes(productId: string, quantity: number): void {
  const others = { ...cart };
  delete others[productId];
  const room = MAX_BOXES_PER_ORDER - cartSize(others);
  const allowed = Math.min(Math.max(0, quantity), room);
  change(allowed > 0 ? { ...others, [productId]: allowed } : others);
}

export const clearCart = (): void => change({});
