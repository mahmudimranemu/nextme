import { describe, expect, it } from 'vitest';
import {
  canUse,
  intakePace,
  nextMealCardMode,
  nextSlot,
  observedPace,
  project,
  rankMenu,
  rankNextMealOptions,
  rankNextMeals,
  trendWeight,
  weightMorph,
} from '../src/index.js';
import type { MealCandidate, MenuDish, NextMealContext } from '../src/index.js';

const ctx: NextMealContext = {
  slot: 'lunch',
  budgetKcal: 600,
  proteinLeftForSlotG: 35,
  dietPrefs: ['halal'],
  allergens: ['peanuts'],
  dislikes: ['mushroom'],
  isPremium: false,
};

function candidate(partial: Partial<MealCandidate>): MealCandidate {
  return {
    id: 'x',
    title: 'Meal',
    slots: ['lunch'],
    kcal: 600,
    proteinG: 35,
    timeMin: 20,
    tier: 'free',
    diet: ['halal'],
    allergens: [],
    ingredients: ['chicken', 'rice'],
    ...partial,
  };
}

describe('next-meal engine (§8.7)', () => {
  it('orders by score; favourite on-budget meal wins; labels applied', () => {
    const ranked = rankNextMeals(
      [
        candidate({ id: 'plain', kcal: 550, proteinG: 25 }),
        candidate({ id: 'fav', isFavourite: true }),
        candidate({ id: 'over', kcal: 900, proteinG: 40 }),
        candidate({ id: 'recent', lastEatenDaysAgo: 1 }),
      ],
      ctx,
    );
    expect(ranked[0]?.candidate.id).toBe('fav');
    expect(ranked[0]?.label).toBe('Best fit');
    expect(ranked.map((r) => r.candidate.id)).not.toContain('over');
  });
  it('filters diet prefs, allergens, dislikes, premium tier for free users', () => {
    const ranked = rankNextMeals(
      [
        candidate({ id: 'ok' }),
        candidate({ id: 'not-halal', diet: [] }),
        candidate({ id: 'peanut', allergens: ['peanuts'] }),
        candidate({ id: 'mushroom', ingredients: ['mushroom'] }),
        candidate({ id: 'premium', tier: 'premium' }),
        candidate({ id: 'dinner-only', slots: ['dinner'] }),
      ],
      ctx,
    );
    expect(ranked.map((r) => r.candidate.id)).toEqual(['ok']);
  });
  it('next slot window logic', () => {
    const schedule = [
      { slot: 'breakfast' as const, time: '08:00', enabled: true, logged: true },
      { slot: 'lunch' as const, time: '13:00', enabled: true, logged: false },
      { slot: 'dinner' as const, time: '19:00', enabled: true, logged: false },
    ];
    expect(nextSlot(schedule, 12 * 60)).toEqual({ slot: 'lunch', tomorrow: false });
    expect(nextSlot(schedule, 16 * 60)).toEqual({ slot: 'dinner', tomorrow: false });
    const allLogged = schedule.map((s) => ({ ...s, logged: true }));
    expect(nextSlot(allLogged, 21 * 60)).toEqual({ slot: 'breakfast', tomorrow: true });
  });
  it('evening after dinner points at tomorrow, respecting disabled breakfast', () => {
    const schedule = [
      { slot: 'breakfast' as const, time: '08:00', enabled: true, logged: false },
      { slot: 'lunch' as const, time: '13:00', enabled: true, logged: false },
      { slot: 'dinner' as const, time: '19:30', enabled: true, logged: true },
    ];
    // 22:00, dinner done, earlier slots missed: next meal is tomorrow.
    expect(nextSlot(schedule, 22 * 60)).toEqual({ slot: 'breakfast', tomorrow: true });
    const noBreakfast = schedule.map((s) =>
      s.slot === 'breakfast' ? { ...s, enabled: false } : s,
    );
    expect(nextSlot(noBreakfast, 22 * 60)).toEqual({ slot: 'lunch', tomorrow: true });
  });
  it('options include below-threshold eligible meals so the card never vanishes', () => {
    const weak = candidate({ id: 'weak', kcal: 200, proteinG: 5 });
    expect(rankNextMeals([weak], ctx)).toEqual([]);
    const options = rankNextMealOptions([weak], ctx);
    expect(options).toHaveLength(1);
    expect(options[0]?.candidate.id).toBe('weak');
    expect(options[0]?.label).toBeNull();
    // Ineligible meals stay excluded even from the fallback list.
    expect(rankNextMealOptions([candidate({ diet: [] })], ctx)).toEqual([]);
  });
  it('card mode: tomorrow in the evening, preview on wrap-up states, empty fallback', () => {
    expect(nextMealCardMode({ dayState: 'day1', tomorrow: false, hasSuggestion: true })).toBe(
      'today',
    );
    expect(nextMealCardMode({ dayState: 'main', tomorrow: true, hasSuggestion: true })).toBe(
      'tomorrow',
    );
    expect(nextMealCardMode({ dayState: 'complete', tomorrow: true, hasSuggestion: true })).toBe(
      'preview',
    );
    expect(nextMealCardMode({ dayState: 'over', tomorrow: true, hasSuggestion: true })).toBe(
      'preview',
    );
    expect(nextMealCardMode({ dayState: 'main', tomorrow: true, hasSuggestion: false })).toBe(
      'empty',
    );
    expect(nextMealCardMode({ dayState: 'main', tomorrow: false, hasSuggestion: false })).toBe(
      'empty',
    );
  });
});

describe('projection engine (§9.3)', () => {
  it('trend weight EMA and morph mapping', () => {
    expect(trendWeight(84, [{ date: '2027-01-11', weightKg: 83 }])).toBeCloseTo(83.75, 5);
    expect(weightMorph(18.5)).toBe(0);
    expect(weightMorph(40)).toBe(1);
    expect(weightMorph(29.25)).toBeCloseTo(0.5, 5);
  });
  it('falls back to plan pace with insufficient weigh-ins/intake', () => {
    expect(observedPace(84, [{ date: '2027-01-04', weightKg: 84 }], '2027-01-18')).toBeNull();
    expect(
      intakePace([{ date: '2027-01-17', kcal: 1900, foodLogCount: 3 }], 2450, '2027-01-18'),
    ).toBeNull();
    const p = project({
      startWeightKg: 84,
      targetWeightKg: 72,
      planPaceKgPerWeek: 0.5,
      tdeeKcal: 2450,
      weighIns: [],
      intakeDays: [],
      today: '2027-01-04',
    });
    expect(p.blendedPaceKgPerWeek).toBe(0.5);
    expect(p.projectedGoalDate).toBe('2027-06-21');
    expect(p.twoFutures.last7DaysPaceKgPerWeek).toBeNull();
    expect(p.monthStops).toHaveLength(2);
  });
  it('paused pace shows no goal date', () => {
    const days = Array.from({ length: 5 }, (_, i) => ({
      date: `2027-01-${13 + i}`,
      kcal: 2600,
      foodLogCount: 3,
    }));
    const p = project({
      startWeightKg: 84,
      targetWeightKg: 72,
      planPaceKgPerWeek: 0.5,
      tdeeKcal: 2450,
      weighIns: [],
      intakeDays: days,
      today: '2027-01-18',
    });
    expect(p.paused).toBe(true);
    expect(p.projectedGoalDate).toBeNull();
  });
});

describe('menu ranking (§8.6) and gating (§10.3)', () => {
  const dish = (partial: Partial<MenuDish>): MenuDish => ({
    name: 'Dish',
    kcalLow: 550,
    kcalHigh: 650,
    proteinG: 35,
    carbsG: 50,
    fatG: 20,
    likelyAllergens: [],
    dietFlags: ['halal'],
    ...partial,
  });
  it('allergen dish never in top picks', () => {
    const ranked = rankMenu(
      [
        dish({ name: 'Peanut chicken', likelyAllergens: ['peanuts'] }),
        dish({ name: 'Grilled salmon' }),
        dish({ name: 'Pork ribs', dietFlags: [] }),
      ],
      { remainingKcal: 600, dietPrefs: ['halal'], allergens: ['peanuts'], dislikes: [] },
    );
    expect(ranked.topPicks.map((r) => r.dish.name)).toEqual(['Grilled salmon']);
    expect(ranked.notGreatFit.map((r) => r.dish.name)).toContain('Peanut chicken');
    expect(ranked.notGreatFit[0]?.reason).toMatch(/check with staff/);
    const all = [...ranked.topPicks, ...ranked.moderate, ...ranked.notGreatFit];
    expect(all.map((r) => r.dish.name)).not.toContain('Pork ribs');
  });
  it('gating matrix and quotas', () => {
    const free = { premium: false };
    const premium = { premium: true, expiresAt: '2027-12-31T00:00:00Z' };
    const now = new Date('2027-01-04T12:00:00Z');
    expect(
      canUse('text_logging', free, { photoUsedToday: 9, menuUsedThisWeek: 9 }, now).allowed,
    ).toBe(true);
    expect(canUse('photo_logging', free, { photoUsedToday: 3, menuUsedThisWeek: 0 }, now)).toEqual({
      allowed: false,
      reason: 'quota_exceeded',
      limit: 3,
    });
    expect(canUse('menu_scan', free, { photoUsedToday: 0, menuUsedThisWeek: 1 }, now).allowed).toBe(
      false,
    );
    expect(
      canUse('vision_live_projection', free, { photoUsedToday: 0, menuUsedThisWeek: 0 }, now)
        .allowed,
    ).toBe(false);
    expect(
      canUse('vision_live_projection', premium, { photoUsedToday: 99, menuUsedThisWeek: 99 }, now)
        .allowed,
    ).toBe(true);
    const expired = { premium: true, expiresAt: '2026-01-01T00:00:00Z' };
    expect(
      canUse('recipes_all', expired, { photoUsedToday: 0, menuUsedThisWeek: 0 }, now).allowed,
    ).toBe(false);
  });
});
