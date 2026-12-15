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
  /** Null when the meal is eligible but below the Good-fit threshold. */
  label: FitLabel | null;
}

/**
 * Every eligible meal for the slot, best first — including below-threshold
 * ones, so the Next Meal card always has a suggestion when any meal fits
 * the user's diet/allergen rules (evening/tomorrow budgets included).
 */
export function rankNextMealOptions(
  candidates: MealCandidate[],
  ctx: NextMealContext,
): RankedMeal[] {
  return candidates
    .filter((c) => isEligible(c, ctx))
    .map((candidate) => ({ candidate, ...scoreCandidate(candidate, ctx) }))
    .sort((a, b) => b.score - a.score);
}

/** Ranked suggestions with score >= 55, best first. Card = [0], C5 = next 3. */
export function rankNextMeals(candidates: MealCandidate[], ctx: NextMealContext): RankedMeal[] {
  return rankNextMealOptions(candidates, ctx).filter((r) => r.label !== null);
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
  // Evening / everything logged: tomorrow's first enabled slot (usually
  // breakfast, but respect schedules with breakfast switched off).
  const firstEnabled = schedule
    .filter((s) => s.enabled)
    .sort((a, b) => toMin(a.time) - toMin(b.time))[0];
  return { slot: firstEnabled?.slot ?? 'breakfast', tomorrow: true };
}

export type NextMealCardMode = 'today' | 'tomorrow' | 'preview' | 'empty';

/**
 * How Today presents the next meal (C1–C4):
 * - day1/main, slot today → green card with Done/Change/Log photo
 * - day1/main, slot tomorrow (evening) → same green card labelled
 *   "Tomorrow", Plan/Change instead of Done (never log into today)
 * - complete/over → C3/C4 wrap-up designs: tomorrow preview banner + Change
 * - no eligible meal → graceful empty card, never a missing hero
 */
export function nextMealCardMode(input: {
  dayState: 'day1' | 'main' | 'complete' | 'over';
  tomorrow: boolean;
  hasSuggestion: boolean;
}): NextMealCardMode {
  if (input.dayState === 'complete' || input.dayState === 'over') return 'preview';
  if (!input.hasSuggestion) return 'empty';
  return input.tomorrow ? 'tomorrow' : 'today';
}
