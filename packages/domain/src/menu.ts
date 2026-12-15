// M5 menu scan ranking (spec §8.6). Pure logic: allergen-likely dishes are
// NEVER top picks and never labelled safe; labels Best fit/Good fit match
// the next-meal engine thresholds.

export interface MenuDishInput {
  name: string;
  description?: string;
  kcalLow: number;
  kcalHigh: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  likelyAllergens: string[];
  dietFlags: string[];
  tips: string[];
}

export type MenuSection = 'top' | 'moderation' | 'notToday';

export interface RankedMenuDish extends MenuDishInput {
  kcal: number;
  score: number;
  label: 'Best fit' | 'Good fit' | null;
  section: MenuSection;
  allergenWarning: string[];
  swapFor?: string;
}

export const ALLERGEN_DISCLAIMER =
  "Menus don't always list every ingredient. If you have an allergy, always check with staff.";

export function rankMenuDishes(
  dishes: MenuDishInput[],
  input: {
    remainingKcal: number;
    allergens: string[];
    dietPrefs: string[];
    dislikes: string[];
  },
): RankedMenuDish[] {
  const allergens = input.allergens.map((a) => a.toLowerCase());
  const dislikes = input.dislikes.map((d) => d.toLowerCase());
  const scored = dishes.map((dish) => {
    const kcal = Math.round((dish.kcalLow + dish.kcalHigh) / 2);
    const allergenWarning = dish.likelyAllergens.filter((a) =>
      allergens.includes(a.toLowerCase()),
    );
    const disliked = dislikes.some((d) => dish.name.toLowerCase().includes(d));
    const dietMismatch = input.dietPrefs.some(
      (pref) =>
        ['halal', 'vegetarian', 'vegan', 'gluten_free'].includes(pref) &&
        !dish.dietFlags.map((f) => f.toLowerCase()).includes(pref),
    );
    // Score: kcal fit to remaining budget + protein density.
    const fitRatio = input.remainingKcal > 0 ? kcal / input.remainingKcal : 1;
    let score = 100 - Math.abs(1 - fitRatio) * 70;
    score += Math.min(15, dish.proteinG / 3);
    if (kcal > input.remainingKcal) score -= (kcal - input.remainingKcal) / 12;
    if (disliked) score -= 25;
    if (dietMismatch) score -= 20;
    score = Math.max(0, Math.min(100, Math.round(score)));
    return { dish, kcal, allergenWarning, score };
  });

  const eligible = scored
    .filter((s) => s.allergenWarning.length === 0)
    .sort((a, b) => b.score - a.score);
  const topNames = new Set(eligible.slice(0, 3).map((s) => s.dish.name));
  const bestSwap = eligible[0]?.dish.name;

  return scored
    .map(({ dish, kcal, allergenWarning, score }): RankedMenuDish => {
      const isTop = topNames.has(dish.name) && score >= 55;
      const section: MenuSection = isTop
        ? 'top'
        : kcal > input.remainingKcal + 150 || allergenWarning.length > 0
          ? 'notToday'
          : 'moderation';
      return {
        ...dish,
        kcal,
        score,
        label: isTop ? (score >= 75 ? 'Best fit' : 'Good fit') : null,
        section,
        allergenWarning,
        swapFor: section === 'notToday' && bestSwap !== dish.name ? bestSwap : undefined,
      };
    })
    .sort((a, b) => {
      const order = { top: 0, moderation: 1, notToday: 2 } as const;
      return order[a.section] - order[b.section] || b.score - a.score;
    });
}
