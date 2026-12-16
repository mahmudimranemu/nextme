import {
  ACTIVITY_FACTOR,
  DEFAULT_PACE_GAIN,
  DEFAULT_PACE_LOSE,
  GLASS_ML,
  KCAL_FLOOR,
  KCAL_PER_KG,
  MAX_PACE_GAIN,
  WATER_ML_PER_KG,
} from '../constants.js';
import { addDays, diffDays, parseDate } from '../dates.js';
import type {
  ActivityLevel,
  BmiBand,
  DietStyle,
  MealSlot,
  Plan,
  ProfileInput,
  SexForCalc,
} from '../types.js';

// ---------- §7.1 BMI ----------
export function bmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function bmiBand(value: number): BmiBand {
  if (value < 18.5) return 'underweight';
  if (value < 25) return 'healthy';
  if (value < 30) return 'overweight';
  return 'obese';
}

export function healthyRangeKg(heightCm: number): { minKg: number; maxKg: number } {
  const heightM = heightCm / 100;
  return {
    minKg: Math.round(18.5 * heightM * heightM),
    maxKg: Math.round(24.9 * heightM * heightM),
  };
}

// ---------- §7.2 Energy ----------
export function ageFromBirthYear(birthYear: number, onDate: string): number {
  return parseDate(onDate).getUTCFullYear() - birthYear;
}

export function bmr(input: {
  sexForCalc: SexForCalc;
  weightKg: number;
  heightCm: number;
  age: number;
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  if (input.sexForCalc === 'male') return base + 5;
  if (input.sexForCalc === 'female') return base - 161;
  return (base + 5 + (base - 161)) / 2;
}

export function tdee(bmrValue: number, activity: ActivityLevel): number {
  return bmrValue * ACTIVITY_FACTOR[activity];
}

/** TDEE rounded for display (nearest 10). */
export function tdeeDisplay(bmrValue: number, activity: ActivityLevel): number {
  return Math.round(tdee(bmrValue, activity) / 10) * 10;
}

// ---------- §7.3 Pace, safety, daily target ----------
export function maxSafePaceKgPerWeek(goalType: 'lose' | 'gain', currentWeightKg: number): number {
  if (goalType === 'gain') return MAX_PACE_GAIN;
  return Math.min(1.0, 0.01 * currentWeightKg);
}

export function requestedPaceKgPerWeek(
  currentKg: number,
  targetKg: number,
  startDate: string,
  requestedDate: string,
): number {
  const weeks = diffDays(startDate, requestedDate) / 7;
  if (weeks <= 0) return Number.POSITIVE_INFINITY;
  return Math.abs(currentKg - targetKg) / weeks;
}

export type PlanResult =
  | { ok: true; plan: Plan; notes: string[] }
  | {
      ok: false;
      reason:
        | 'under_18'
        | 'lose_unavailable_underweight'
        | 'target_below_healthy_range'
        | 'unsafe_pace';
      message: string;
      suggestedPaceKgPerWeek?: number;
      suggestedGoalDate?: string;
    };

export function buildPlan(
  profile: ProfileInput,
  opts: { targetWeightKg: number; startDate: string; requestedDate?: string },
): PlanResult {
  const { startDate } = opts;
  const age = ageFromBirthYear(profile.birthYear, startDate);
  if (age < 18) {
    return { ok: false, reason: 'under_18', message: 'Shapeward plans are for adults (18+).' };
  }

  const notes: string[] = [];
  let goalType = profile.goalType;
  const pregnant = profile.healthFlags?.includes('pregnant_or_breastfeeding') ?? false;
  if (pregnant && goalType === 'lose') {
    goalType = 'maintain';
    notes.push('pregnancy_maintain_doctor_note');
  }

  const currentBmi = bmi(profile.currentWeightKg, profile.heightCm);
  if (goalType === 'lose' && currentBmi < 18.5) {
    return {
      ok: false,
      reason: 'lose_unavailable_underweight',
      message: 'A weight-loss goal is not available below a healthy BMI. Maintain or gain instead.',
    };
  }

  const healthy = healthyRangeKg(profile.heightCm);
  let targetKg = opts.targetWeightKg;
  if (goalType === 'maintain' || goalType === 'lean_muscle') targetKg = profile.currentWeightKg;
  if (goalType === 'lose' && targetKg < healthy.minKg) {
    return {
      ok: false,
      reason: 'target_below_healthy_range',
      message: `Target is below your healthy range (${healthy.minKg}–${healthy.maxKg} kg).`,
    };
  }

  const bmrValue = bmr({
    sexForCalc: profile.sexForCalc,
    weightKg: profile.currentWeightKg,
    heightCm: profile.heightCm,
    age,
  });
  const tdeeValue = tdee(bmrValue, profile.activity);

  let pace = 0;
  if (goalType === 'lose' || goalType === 'gain') {
    const defaultPace = goalType === 'lose' ? DEFAULT_PACE_LOSE : DEFAULT_PACE_GAIN;
    pace = defaultPace;
    if (opts.requestedDate) {
      const requested = requestedPaceKgPerWeek(
        profile.currentWeightKg,
        targetKg,
        startDate,
        opts.requestedDate,
      );
      const maxSafe = maxSafePaceKgPerWeek(goalType, profile.currentWeightKg);
      if (requested > maxSafe) {
        const days = Math.ceil((Math.abs(profile.currentWeightKg - targetKg) / defaultPace) * 7);
        return {
          ok: false,
          reason: 'unsafe_pace',
          message: 'That pace is faster than is safe. A steadier date is suggested.',
          suggestedPaceKgPerWeek: defaultPace,
          suggestedGoalDate: addDays(startDate, days),
        };
      }
      if (requested > 0) pace = requested;
    }
  }

  const dailyDelta = (pace * KCAL_PER_KG) / 7;
  let dailyKcalRaw = tdeeValue;
  if (goalType === 'lose') dailyKcalRaw = tdeeValue - dailyDelta;
  if (goalType === 'gain') dailyKcalRaw = tdeeValue + dailyDelta;

  const floor = KCAL_FLOOR[profile.sexForCalc];
  if (goalType === 'lose' && dailyKcalRaw < floor) {
    dailyKcalRaw = floor;
    pace = Math.max(0, ((tdeeValue - floor) * 7) / KCAL_PER_KG);
    notes.push('kcal_floor_applied');
  }
  const dailyKcal = Math.round(dailyKcalRaw / 50) * 50;

  const kgToChange = Math.abs(profile.currentWeightKg - targetKg);
  const goalDate =
    pace > 0 && kgToChange > 0
      ? addDays(startDate, Math.ceil((kgToChange / pace) * 7))
      : startDate;

  const dietStyle: DietStyle = goalType === 'lean_muscle' ? 'higher_protein' : profile.dietStyle;
  const water = waterTarget(profile.currentWeightKg);

  return {
    ok: true,
    notes,
    plan: {
      targetWeightKg: targetKg,
      startDate,
      paceKgPerWeek: pace,
      dailyKcal,
      macros: macrosFor(dailyKcal, dietStyle, profile.currentWeightKg),
      waterMl: water.waterMl,
      waterGlasses: water.waterGlasses,
      goalDate,
      version: 1,
    },
  };
}

// ---------- §7.4 Macros ----------
export function macrosFor(
  dailyKcal: number,
  dietStyle: DietStyle,
  currentWeightKg: number,
): Plan['macros'] {
  let proteinKcal: number;
  let carbsKcal: number;
  let fatKcal: number;
  if (dietStyle === 'higher_protein') {
    proteinKcal = Math.min(1.8 * currentWeightKg * 4, 0.35 * dailyKcal);
    const remainder = dailyKcal - proteinKcal;
    carbsKcal = remainder * 0.6;
    fatKcal = remainder * 0.4;
  } else {
    const split = {
      balanced: [0.25, 0.45, 0.3],
      lower_carb: [0.3, 0.25, 0.45],
      moderate_carb: [0.25, 0.4, 0.35],
      plant_protein: [0.25, 0.45, 0.3],
    }[dietStyle] as [number, number, number];
    proteinKcal = dailyKcal * split[0];
    carbsKcal = dailyKcal * split[1];
    fatKcal = dailyKcal * split[2];
  }
  return {
    proteinG: Math.round(proteinKcal / 4),
    carbsG: Math.round(carbsKcal / 4),
    fatG: Math.round(fatKcal / 9),
    fibreG: Math.max(25, Math.round((14 * dailyKcal) / 1000)),
  };
}

// ---------- §7.5 Water ----------
export function waterTarget(currentWeightKg: number): { waterMl: number; waterGlasses: number } {
  const clamped = Math.min(3500, Math.max(1500, WATER_ML_PER_KG * currentWeightKg));
  const waterMl = Math.round(clamped / GLASS_ML) * GLASS_ML;
  return { waterMl, waterGlasses: waterMl / GLASS_ML };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function waterPacing(input: {
  waterMl: number;
  loggedMl: number;
  wake: string;
  sleep: string;
  nowMinutes: number;
}): { expectedMl: number; glassesLeft: number; behindByGlasses: number; onTrack: boolean } {
  const wake = toMinutes(input.wake);
  const end = toMinutes(input.sleep) - 60;
  const span = Math.max(1, end - wake);
  const elapsed = Math.min(span, Math.max(0, input.nowMinutes - wake));
  const expectedMl = (input.waterMl * elapsed) / span;
  const behindByGlasses = Math.max(0, Math.ceil((expectedMl - input.loggedMl) / GLASS_ML));
  return {
    expectedMl: Math.round(expectedMl),
    glassesLeft: Math.max(0, Math.ceil((input.waterMl - input.loggedMl) / GLASS_ML)),
    behindByGlasses,
    // Spec: nudge only if logged < expected − 1 glass.
    onTrack: input.loggedMl >= expectedMl - GLASS_ML,
  };
}

// ---------- §7.6 Meal budgets ----------
export const MEAL_WEIGHTS: Record<MealSlot, number> = {
  breakfast: 25,
  lunch: 35,
  snack: 10,
  dinner: 30,
  evening_snack: 0, // takes 5 from dinner when enabled (see mealBudgets)
};

export function mealBudgets(
  dailyKcal: number,
  enabledSlots: MealSlot[],
): Partial<Record<MealSlot, number>> {
  const weights: Partial<Record<MealSlot, number>> = {};
  for (const slot of enabledSlots) {
    if (slot === 'evening_snack') weights[slot] = 5;
    else if (slot === 'dinner')
      weights[slot] = enabledSlots.includes('evening_snack') ? 25 : 30;
    else weights[slot] = MEAL_WEIGHTS[slot];
  }
  const totalWeight = Object.values(weights).reduce((a, b) => a + (b ?? 0), 0);
  const budgets: Partial<Record<MealSlot, number>> = {};
  if (totalWeight === 0) return budgets;
  for (const slot of enabledSlots) {
    budgets[slot] = Math.round((dailyKcal * (weights[slot] ?? 0)) / totalWeight);
  }
  return budgets;
}

/** Re-split remaining kcal across remaining slots by original weights (§7.6). */
export function redistributeRemaining(
  remainingKcal: number,
  remainingSlots: MealSlot[],
  allEnabledSlots: MealSlot[],
): Partial<Record<MealSlot, number>> {
  const original = mealBudgets(100, allEnabledSlots); // weights as % of 100
  const totalWeight = remainingSlots.reduce((sum, s) => sum + (original[s] ?? 0), 0);
  const out: Partial<Record<MealSlot, number>> = {};
  if (totalWeight === 0) return out;
  for (const slot of remainingSlots) {
    out[slot] = Math.round((remainingKcal * (original[slot] ?? 0)) / totalWeight);
  }
  return out;
}

// ---------- §7.7 Streak ----------
export interface StreakState {
  current: number;
  best: number;
  lastLoggedDate: string | null;
}

export function streakDayCounts(foodLogCount: number, waterLogCount: number): boolean {
  return foodLogCount >= 1 || waterLogCount >= 1;
}

export function updateStreak(state: StreakState, logDate: string): StreakState {
  if (state.lastLoggedDate === logDate) return state;
  const yesterday = addDays(logDate, -1);
  const current = state.lastLoggedDate === yesterday ? state.current + 1 : 1;
  return { current, best: Math.max(state.best, current), lastLoggedDate: logDate };
}
