import type { DietPref } from './types.js';

// §8.6 Menu ranking. Allergen rule: a dish likely containing a listed
// allergen NEVER appears in top picks; it goes to notGreatFit with a reason.
// Never label a dish "safe" for an allergy (mandatory E2 copy lives in UI).
export interface MenuDish {
  name: string;
  description?: string;
  kcalLow: number;
  kcalHigh: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  likelyAllergens: string[];
  dietFlags: DietPref[];
  tips?: string[];
}

export interface RankedDish {
  dish: MenuDish;
  score: number;
  reason?: string;
}

export function rankMenu(
  dishes: MenuDish[],
  ctx: {
    remainingKcal: number;
    dietPrefs: DietPref[];
    allergens: string[];
    dislikes: string[];
    proteinLeftG?: number;
  },
): { topPicks: RankedDish[]; moderate: RankedDish[]; notGreatFit: RankedDish[] } {
  const topPicks: RankedDish[] = [];
  const moderate: RankedDish[] = [];
  const notGreatFit: RankedDish[] = [];
  const budget = Math.max(1, ctx.remainingKcal);

  for (const dish of dishes) {
    // Diet-pref conflicts are excluded entirely (§8.6).
    if (!ctx.dietPrefs.every((pref) => dish.dietFlags.includes(pref))) continue;

    const allergenHit = dish.likelyAllergens.find((a) => ctx.allergens.includes(a));
    const kcalMid = (dish.kcalLow + dish.kcalHigh) / 2;
    const fitKcal = 40 * Math.max(0, 1 - Math.abs(kcalMid - budget) / budget);
    const fitProt =
      25 * Math.min(1, dish.proteinG / Math.max(1, ctx.proteinLeftG ?? 30));
    const over = kcalMid > budget * 1.25 ? -50 : 0;
    const score = fitKcal + fitProt + over;

    if (allergenHit) {
      notGreatFit.push({
        dish,
        score,
        reason: `May contain ${allergenHit} — check with staff.`,
      });
      continue;
    }
    if (ctx.dislikes.some((d) => dish.name.toLowerCase().includes(d.toLowerCase()))) {
      notGreatFit.push({ dish, score, reason: 'Contains something you dislike.' });
      continue;
    }
    if (score >= 55) topPicks.push({ dish, score });
    else if (score >= 35) moderate.push({ dish, score });
    else notGreatFit.push({ dish, score, reason: 'Over your remaining calories.' });
  }

  const byScore = (a: RankedDish, b: RankedDish) => b.score - a.score;
  topPicks.sort(byScore);
  moderate.sort(byScore);
  notGreatFit.sort(byScore);
  return { topPicks: topPicks.slice(0, 3), moderate: [...topPicks.slice(3), ...moderate], notGreatFit };
}

export const MENU_ALLERGEN_COPY =
  "Menus don't always list every ingredient. If you have an allergy, always check with staff.";
