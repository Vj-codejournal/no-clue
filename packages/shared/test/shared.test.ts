import { describe, expect, test } from 'vitest';
import {
  barFill,
  cleanLine,
  milestonesCrossed,
  orderNumberSchema,
  phoneSchema,
  progressOf,
  SEED_MILESTONES,
  SEED_STOPS,
  tripOf,
  visibleLength,
} from '../src/index.ts';

const milestones = SEED_MILESTONES.map((m) => ({ ...m, dare: null }));

describe('progress', () => {
  test.each([
    [0, 0, 100, 100],
    [99, 0, 100, 1],
    [100, 1, 250, 150],
    [640, 3, 1000, 360],
    [4999, 5, 5000, 1],
  ])('%i orders: %i hit, working towards %i, %i to go', (n, hit, active, toGo) => {
    const p = progressOf(n, milestones);
    expect([p.hit.length, p.active?.target, p.toGo]).toEqual([hit, active, toGo]);
  });
  test('all done has no active milestone', () => {
    expect(progressOf(5000, milestones)).toMatchObject({ active: null, toGo: 0 });
  });
  test('crossing a target counts once, and passing two at a time counts both', () => {
    expect(milestonesCrossed(999, 1000, milestones).map((m) => m.target)).toEqual([1000]);
    expect(milestonesCrossed(1000, 1001, milestones)).toEqual([]);
    expect(milestonesCrossed(90, 260, milestones).map((m) => m.target)).toEqual([100, 250]);
    expect(milestonesCrossed(1000, 999, milestones)).toEqual([]);
  });
  test('each milestone owns an equal share of the bar', () => {
    expect([0, 50, 100, 250, 750, 5000, 9000].map((n) => barFill(n, milestones) * 6)).toEqual([0, 0.5, 1, 2, 3.5, 6, 6]);
  });
});

test('the trip knows visited, current and next', () => {
  const stops = SEED_STOPS.map((s) => ({ ...s, dare: null }));
  const trip = tripOf({ stops, currentStopId: 'jaipur' });
  expect([trip.current?.name, trip.next?.name]).toEqual(['Jaipur', 'Kota']);
  expect([3, 4, 5].map(trip.stateOf)).toEqual(['visited', 'current', 'upcoming']);
  expect(tripOf({ stops, currentStopId: 'kanyakumari' }).next).toBeNull();
});

test.each(['98765 43210', '098765-43210', '+91 98765 43210', '0091 9876543210', '919876543210'])('phone %s', (raw) => {
  expect(phoneSchema.parse(raw)).toBe('+919876543210');
});
test.each(['12345', '5876543210', '+1 415 555 0100', '98765432101'])('refuses phone %s', (raw) => {
  expect(phoneSchema.safeParse(raw).success).toBe(false);
});
test.each(['nk-7f3k9q', 'NK 7F3 K9Q', '#7f3k9q'])('order number %s', (raw) => {
  expect(orderNumberSchema.parse(raw)).toBe('NK-7F3K9Q');
});
test('hidden characters are removed and joined emoji survive', () => {
  expect(cleanLine('a\u0000b\u202Ec\n\td')).toBe('a b c d');
  expect(cleanLine('👨‍👩‍👧')).toBe('👨‍👩‍👧');
  expect(visibleLength('👨‍👩‍👧क्षि!')).toBe(3);
});
