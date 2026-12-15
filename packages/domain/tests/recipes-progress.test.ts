import { describe, expect, it } from 'vitest';
import {
  celebrationFor,
  filterRecipes,
  milestones,
  progressPercent,
  scaleRecipeNutrition,
  streakCalendar,
  type RecipeLike,
} from '../src/index.js';

const recipes: RecipeLike[] = [
  { id: 'a', title: 'Salmon with quinoa', slots: ['dinner'], kcal: 560, proteinG: 38, timeMin: 20, tier: 'free', diet: ['halal', 'gluten_free'], allergens: ['fish'], ingredients: ['salmon', 'quinoa'] },
  { id: 'b', title: 'Carrot cabbage soup', slots: ['lunch'], kcal: 320, proteinG: 12, timeMin: 15, tier: 'free', diet: ['halal', 'vegetarian', 'vegan'], allergens: [], ingredients: ['carrot', 'cabbage', 'papaya'] },
  { id: 'c', title: 'Peanut noodles', slots: ['dinner'], kcal: 640, proteinG: 28, timeMin: 12, tier: 'premium', diet: ['vegetarian'], allergens: ['peanuts'], ingredients: ['noodles', 'peanut'] },
];

describe('recipe filters (G1)', () => {
  it('combined ingredient search needs every term', () => {
    expect(filterRecipes(recipes, { query: 'carrot + cabbage' }).map((r) => r.id)).toEqual(['b']);
    expect(filterRecipes(recipes, { query: 'carrot salmon' })).toHaveLength(0);
  });
  it('slot, kcal, time, protein, diet, allergen filters', () => {
    expect(filterRecipes(recipes, { slot: 'dinner', maxKcal: 600 }).map((r) => r.id)).toEqual(['a']);
    expect(filterRecipes(recipes, { maxTimeMin: 15, highProtein: true }).map((r) => r.id)).toEqual(['c']);
    expect(filterRecipes(recipes, { dietPrefs: ['halal'], allergens: ['fish'] }).map((r) => r.id)).toEqual(['b']);
  });
  it('servings scale nutrition', () => {
    expect(scaleRecipeNutrition({ kcal: 560, proteinG: 38, carbsG: 44, fatG: 22, fibreG: 7 }, 2).kcal).toBe(1120);
  });
});

describe('progress (H1-H3)', () => {
  it('percent and milestones', () => {
    expect(progressPercent(84, 80.6, 72)).toBe(28);
    const ms = milestones(84, 80.6, 72);
    expect(ms.map((m) => m.state)).toEqual(['reached', 'next', 'ahead', 'goal']);
    expect(ms[0]?.weightKg).toBe(81);
  });
  it('streak calendar is Monday-first with logged days', () => {
    const cal = streakCalendar('2027-01-15', ['2027-01-15', '2027-01-14']);
    const flat = cal.weeks.flat();
    expect(flat.find((d) => d.isToday)?.logged).toBe(true);
    expect(cal.monthLabel).toContain('January');
  });
  it('celebration: milestone beats streak, seen ones skipped', () => {
    expect(
      celebrationFor({ percent: 28, streakDays: 7, seenMilestones: [], seenStreaks: [] }),
    ).toEqual({ kind: 'milestone', percent: 25 });
    expect(
      celebrationFor({ percent: 28, streakDays: 7, seenMilestones: [25], seenStreaks: [] }),
    ).toEqual({ kind: 'streak', days: 7 });
    expect(
      celebrationFor({ percent: 10, streakDays: 3, seenMilestones: [], seenStreaks: [] }),
    ).toBeNull();
  });
});
