import { describe, expect, it } from 'vitest';
import {
  aiTotals,
  isoWeekKey,
  menuQuota,
  nextMonday,
  normalizeAiItems,
  photoQuota,
  scaleAiItem,
} from '../src/index.js';

describe('AI item normalisation (§8)', () => {
  it('keeps ranges, clamps kcal inside range, caps junk', () => {
    const items = normalizeAiItems([
      { name: 'Chicken wrap', kcalLow: 420, kcalHigh: 480, kcal: 999, proteinG: 28, carbsG: 45, fatG: 16, fibreG: 4, confidence: 'medium' },
      { name: 'Latte', kcal: 170, proteinG: 6, carbsG: 18, fatG: 6, fibreG: 0 },
      { name: '', kcal: 100 },
      'garbage',
    ]);
    expect(items).toHaveLength(2);
    expect(items?.[0]?.kcal).toBe(480);
    expect(items?.[1]?.kcalLow).toBe(153);
    expect(items?.[1]?.kcalHigh).toBe(187);
  });
  it('returns null when nothing usable (J2, quota not consumed)', () => {
    expect(normalizeAiItems([])).toBeNull();
    expect(normalizeAiItems(null)).toBeNull();
    expect(normalizeAiItems([{ kcal: 100 }])).toBeNull();
  });
  it('totals are ranges with a log value; portion scaling works', () => {
    const items = normalizeAiItems([
      { name: 'Wrap', kcalLow: 420, kcalHigh: 480, kcal: 450, proteinG: 28, carbsG: 45, fatG: 16, fibreG: 4 },
      { name: 'Latte', kcalLow: 150, kcalHigh: 190, kcal: 170, proteinG: 6, carbsG: 18, fatG: 6, fibreG: 0 },
    ])!;
    expect(aiTotals(items)).toMatchObject({ kcalLow: 570, kcalHigh: 670, kcal: 620, proteinG: 34 });
    expect(scaleAiItem(items[0]!, 'L').kcal).toBe(630);
    expect(scaleAiItem(items[0]!, 'S').kcalLow).toBe(294);
  });
});

describe('AI quotas (§8.2)', () => {
  it('photo: 3/day free, unlimited premium', () => {
    expect(photoQuota(2, false)).toEqual({ allowed: true, left: 1, limit: 3 });
    expect(photoQuota(3, false).allowed).toBe(false);
    expect(photoQuota(99, true).allowed).toBe(true);
  });
  it('menu: 1/week free; ISO week keys reset Monday', () => {
    expect(menuQuota(1, false).allowed).toBe(false);
    expect(menuQuota(0, false).left).toBe(1);
    // 2027-01-04 is a Monday.
    expect(isoWeekKey('2027-01-04')).toBe('2027-W01');
    expect(isoWeekKey('2027-01-10')).toBe('2027-W01');
    expect(isoWeekKey('2027-01-11')).toBe('2027-W02');
    expect(nextMonday('2027-01-06')).toBe('2027-01-11');
  });
});
