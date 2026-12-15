import { describe, expect, it } from 'vitest';
import { rankMenuDishes, type MenuDishInput } from '../src/index.js';

const dish = (partial: Partial<MenuDishInput>): MenuDishInput => ({
  name: 'Dish',
  kcalLow: 500,
  kcalHigh: 580,
  proteinG: 35,
  carbsG: 40,
  fatG: 18,
  likelyAllergens: [],
  dietFlags: ['halal'],
  tips: [],
  ...partial,
});

describe('menu ranking (§8.6)', () => {
  const dishes = [
    dish({ name: 'Grilled Chicken Shawarma Bowl', kcalLow: 560, kcalHigh: 640, proteinG: 42 }),
    dish({ name: 'Peanut Satay Skewers', kcalLow: 520, kcalHigh: 600, proteinG: 40, likelyAllergens: ['peanuts'] }),
    dish({ name: 'Crispy Double Burger & Fries', kcalLow: 920, kcalHigh: 980, proteinG: 38 }),
    dish({ name: 'Warm Lentil Soup', kcalLow: 420, kcalHigh: 490, proteinG: 22 }),
    dish({ name: 'Pasta Primavera', kcalLow: 680, kcalHigh: 760, proteinG: 24 }),
  ];
  const ranked = rankMenuDishes(dishes, {
    remainingKcal: 720,
    allergens: ['peanuts'],
    dietPrefs: ['halal'],
    dislikes: [],
  });

  it('allergen-likely dish is never a top pick and carries a warning', () => {
    const satay = ranked.find((d) => d.name.includes('Satay'))!;
    expect(satay.section).not.toBe('top');
    expect(satay.allergenWarning).toEqual(['peanuts']);
    expect(satay.label).toBeNull();
  });
  it('top picks fit budget with Best/Good labels', () => {
    const top = ranked.filter((d) => d.section === 'top');
    expect(top.length).toBeGreaterThan(0);
    expect(top[0]?.name).toBe('Grilled Chicken Shawarma Bowl');
    expect(top.every((d) => d.label != null)).toBe(true);
  });
  it('over-budget dish lands in notToday with a friendly swap', () => {
    const burger = ranked.find((d) => d.name.includes('Burger'))!;
    expect(burger.section).toBe('notToday');
    expect(burger.swapFor).toBe('Grilled Chicken Shawarma Bowl');
  });
  it('never labels anything safe', () => {
    expect(JSON.stringify(ranked).toLowerCase()).not.toContain('safe');
  });
});
