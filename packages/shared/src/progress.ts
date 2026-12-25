import type { Campaign, Milestone, Stop } from './api.ts';

export interface Progress {
  hit: Milestone[];
  /** The milestone being worked towards, or null when every one is hit. */
  active: Milestone | null;
  toGo: number;
}

export function progressOf(preorders: number, milestones: readonly Milestone[]): Progress {
  const hit = milestones.filter((m) => preorders >= m.target);
  const active = milestones.find((m) => preorders < m.target) ?? null;
  return { hit, active, toGo: active ? active.target - preorders : 0 };
}

/** Milestones passed when the counter goes from one number to another. */
export const milestonesCrossed = (
  before: number,
  after: number,
  milestones: readonly Milestone[],
): Milestone[] => milestones.filter((m) => before < m.target && after >= m.target);

/**
 * How full the bar is, from 0 to 1. The targets grow fast (100 to 5,000), so
 * each gap between two milestones gets the same share of the bar. On a linear
 * scale the first three would sit on top of each other.
 */
export function barFill(preorders: number, milestones: readonly Milestone[]): number {
  if (milestones.length === 0) return 0;
  let from = 0;
  for (const [i, m] of milestones.entries()) {
    if (preorders < m.target) {
      return (i + Math.max(0, preorders - from) / (m.target - from)) / milestones.length;
    }
    from = m.target;
  }
  return 1;
}

export type StopState = 'visited' | 'current' | 'upcoming';

export function tripOf(campaign: Pick<Campaign, 'stops' | 'currentStopId'>): {
  index: number;
  current: Stop | undefined;
  next: Stop | null;
  stateOf: (index: number) => StopState;
} {
  const index = Math.max(
    0,
    campaign.stops.findIndex((s) => s.id === campaign.currentStopId),
  );
  return {
    index,
    current: campaign.stops[index],
    next: campaign.stops[index + 1] ?? null,
    stateOf: (i) => (i < index ? 'visited' : i === index ? 'current' : 'upcoming'),
  };
}
