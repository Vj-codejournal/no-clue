import type { Flavour } from '@by/shared';
import auto from './jelly/auto.webp';
import box from './jelly/box.webp';
import chestOpen from './jelly/chest-wide.webp';
import chestOpenSmall from './jelly/chest-wide-small.webp';
import chestShut from './jelly/chest-shut.webp';
import chestShutSmall from './jelly/chest-shut-small.webp';
import dice from './jelly/dice.webp';
import map from './jelly/map.webp';
import mascot from './jelly/mascot.webp';
import currant from './jelly/pouch-currant.webp';
import lychee from './jelly/pouch-lychee.webp';
import orange from './jelly/pouch-orange.webp';

export const jelly = {
  auto,
  box,
  chestOpen,
  chestOpenSmall,
  chestShut,
  chestShutSmall,
  dice,
  map,
  mascot,
} as const;

export const pouches: Record<Flavour, string> = { orange, currant, lychee };
