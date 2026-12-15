import { describe, expect, it } from 'vitest';
import { buildTimeline, paceUpdate, twoFuturesDates, weightAtScrub } from '../src/index.js';

describe('vision timeline (F1/F2)', () => {
  const stops = buildTimeline({
    today: '2027-01-04',
    currentWeightKg: 84,
    targetWeightKg: 72,
    paceKgPerWeek: 0.5,
    goalDate: '2027-06-21',
  });
  it('stops Now/Month1/Month3/Goal with plan weights', () => {
    expect(stops.map((s) => s.weightKg)).toEqual([84, 82, 77.5, 72]);
    expect(stops[3]?.date).toBe('2027-06-21');
  });
  it('scrub interpolates between stops', () => {
    expect(weightAtScrub(stops, 0)).toBe(84);
    expect(weightAtScrub(stops, 1)).toBe(72);
    expect(weightAtScrub(stops, 0.5)).toBe(79.8);
  });
});

describe('two futures + pace update (F3-F5)', () => {
  it('recent slower pace lands later with week difference', () => {
    const result = twoFuturesDates({
      today: '2027-01-04',
      currentWeightKg: 84,
      targetWeightKg: 72,
      planPaceKgPerWeek: 0.5,
      recentPaceKgPerWeek: 0.35,
    });
    expect(result.planDate).toBe('2027-06-21');
    expect(result.differenceWeeks).toBeGreaterThan(5);
  });
  it('pace update kinds are kind, never shaming', () => {
    expect(paceUpdate('2027-06-26', '2027-06-19').kind).toBe('positive');
    expect(paceUpdate('2027-06-19', '2027-06-26').kind).toBe('gentle');
    expect(paceUpdate(null, '2027-06-19').kind).toBe('steady');
  });
});
