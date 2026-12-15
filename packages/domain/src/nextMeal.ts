import type { DietPref, MealSlot } from './types.js';

// §8.7 Next-meal engine (deterministic, on-device).
export interface MealCandidate {
  id: string;
  title: string;
  slots: MealSlot[];
  kcal: number;
  proteinG: number;
  timeMin: number;
  tier: 'free' | 'premium';
  diet: DietPref[]; // dietary flags this meal satisfies
  allergens: string[];
  ingredients: string[];
  isFavourite?: boolean;
  lastEatenDaysAgo?: number | null; // null/undefined = never
}

export interface NextMealContext {
  slot: MealSlot;
  budgetKcal: number;
  proteinLeftForSlotG: number;
  dietPrefs: DietPref[];
  allergens: string[];
  dislikes: string[];
  isPremium: boolean;
}

export type FitLabel = 'Best fit' | 'Good fit';

export function scoreCandidate(
  candidate: MealCandidate,
  ctx: NextMealContext,
): { score: number; label: FitLabel | null } {
  const budget = Math.max(1, ctx.budgetKcal);
  const fitKcal = 40 * Math.max(0, 1 - Math.abs(candidate.kcal - budget) / budget);
  const fitProt = 25 * Math.min(1, candidate.proteinG / Math.max(1, ctx.proteinLeftForSlotG));
  const fav = candidate.isFavourite
    ? 15
    : candidate.lastEatenDaysAgo != null && candidate.lastEatenDaysAgo <= 30
      ? 8
      : 0;
  let variety = 0;
  if (candidate.lastEatenDaysAgo != null) {
    if (candidate.lastEatenDaysAgo <= 3) variety = -20;
    else if (candidate.lastEatenDaysAgo <= 7) variety = -10;
  }
  const quick =
    candidate.timeMin <= 15 && (ctx.slot === 'breakfast' || ctx.slot === 'lunch') ? 5 : 0;
  const over = candidate.kcal > budget * 1.25 ? -50 : 0;
  const score = fitKcal + fitProt + fav + variety + quick + over;
  const label: FitLabel | null = score >= 75 ? 'Best fit' : score >= 55 ? 'Good fit' : null;
  return { score, label };
}

export function isEligible(candidate: MealCandidate, ctx: NextMealContext): boolean {
  if (!candidate.slots.includes(ctx.slot)) return false;
  if (!ctx.isPremium && candidate.tier !== 'free') return false;
  if (!ctx.dietPrefs.every((pref) => candidate.diet.includes(pref))) return false;
  if (candidate.allergens.some((a) => ctx.allergens.includes(a))) return false;
  const ingredients = candidate.ingredients.map((i) => i.toLowerCase());
  if (ctx.dislikes.some((d) => ingredients.includes(d.toLowerCase()))) return false;
  return true;
}

export interface RankedMeal {
  candidate: MealCandidate;
  score: number;
  label: FitLabel;
}

/** Ranked suggestions with score >= 55, best first. Card = [0], C5 = next 3. */
export function rankNextMeals(candidates: MealCandidate[], ctx: NextMealContext): RankedMeal[] {
  return candidates
    .filter((c) => isEligible(c, ctx))
    .map((candidate) => ({ candidate, ...scoreCandidate(candidate, ctx) }))
    .filter((r): r is RankedMeal => r.label !== null)
    .sort((a, b) => b.score - a.score);
}

export interface SlotSchedule {
  slot: MealSlot;
  time: string; // HH:MM local
  enabled: boolean;
  logged: boolean;
}

/**
 * §8.7 next slot: first enabled, unlogged slot within −60min..+3h of now;
 * otherwise next upcoming; after the last slot, tomorrow's breakfast.
 */
export function nextSlot(
  schedule: SlotSchedule[],
  nowMinutes: number,
): { slot: MealSlot; tomorrow: boolean } {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const open = schedule
    .filter((s) => s.enabled && !s.logged)
    .sort((a, b) => toMin(a.time) - toMin(b.time));
  const inWindow = open.find((s) => {
    const t = toMin(s.time);
    return t >= nowMinutes - 60 && t <= nowMinutes + 180;
  });
  if (inWindow) return { slot: inWindow.slot, tomorrow: false };
  const upcoming = open.find((s) => toMin(s.time) > nowMinutes);
  if (upcoming) return { slot: upcoming.slot, tomorrow: false };
  return { slot: 'breakfast', tomorrow: true };
}
