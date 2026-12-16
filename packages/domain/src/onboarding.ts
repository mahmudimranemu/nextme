import { addDays, diffDays } from './dates.js';
import {
  ageFromBirthYear,
  bmi,
  buildPlan,
  healthyRangeKg,
  maxSafePaceKgPerWeek,
  type PlanResult,
} from './health/health.js';
import type {
  ActivityLevel,
  DietPref,
  DietStyle,
  GoalType,
  HealthFlag,
  MealSlot,
  Plan,
  ProfileInput,
  SexForCalc,
} from './types.js';
import type { AvatarConfig } from './schemas/schemas.js';

// M2 onboarding: pure draft state, validation, safety and mapping logic.
// Screens (apps/mobile) render this; formulas stay in health/health.ts (§7).

export const ONBOARDING_STEPS = [
  'A1',
  'A2',
  'B1',
  'B2',
  'B3',
  'B4',
  'B5',
  'B6',
  'B7',
  // B8 is the single "Set your target" step (target + timeframe + summary).
  // Stitch B9 is the same screen in its unsafe-pace guardrail state, not a
  // separate step — rendering both made the screen appear twice (Imran,
  // 15 Dec 2026). The guardrail shows inline on B8 when pace is unsafe.
  'B8',
  'B10',
  'B11',
  'B12',
  'B13',
  'B14',
  'B15',
  'B16',
  'B17',
  'B18',
] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

/**
 * Map a persisted step id from an older draft onto the current flow.
 * Drafts saved before the B8/B9 merge may sit on 'B9' — that was the same
 * "Set your target" screen, so resume them on B8 with answers intact.
 * Unknown values fall back to the start rather than crashing resume.
 */
export function normalizeOnboardingStepId(stepId: unknown): OnboardingStepId {
  if (stepId === 'B9') return 'B8';
  return (ONBOARDING_STEPS as readonly unknown[]).includes(stepId)
    ? (stepId as OnboardingStepId)
    : 'A1';
}

export interface ScheduleMeal {
  slot: MealSlot;
  time: string; // HH:MM
  enabled: boolean;
}

export interface OnboardingDraft {
  stepId: OnboardingStepId;
  displayName: string;
  goalType: GoalType | null;
  sexForCalc: SexForCalc | null;
  birthYear: number | null;
  heightCm: number | null;
  weightKg: number | null;
  weightUnit: 'kg' | 'lb';
  heightUnit: 'cm' | 'ftin';
  activity: ActivityLevel | null;
  dietPrefs: DietPref[];
  allergens: string[];
  dislikes: string;
  healthFlags: HealthFlag[];
  healthConsent: boolean;
  targetWeightKg: number | null;
  /** Chosen pace in kg/week (lose/gain). Null = domain default pace. */
  paceKgPerWeek: number | null;
  /** Optional "reach it by" date (yyyy-MM-dd); domain blocks unsafe pace. */
  requestedDate: string | null;
  dietStyle: DietStyle | null;
  schedule: { wake: string; sleep: string; meals: ScheduleMeal[] };
  avatar: AvatarConfig;
  analyticsConsent: boolean;
  personalisationConsent: boolean;
  notificationPrefs: { meals: boolean; water: boolean; weighIn: boolean; streak: boolean };
}

export function defaultDraft(): OnboardingDraft {
  return {
    stepId: 'A1',
    displayName: '',
    goalType: null,
    sexForCalc: null,
    birthYear: null,
    heightCm: null,
    weightKg: null,
    weightUnit: 'kg',
    heightUnit: 'cm',
    activity: null,
    dietPrefs: [],
    allergens: [],
    dislikes: '',
    healthFlags: [],
    healthConsent: false,
    targetWeightKg: null,
    paceKgPerWeek: null,
    requestedDate: null,
    dietStyle: null,
    schedule: {
      wake: '07:00',
      sleep: '23:00',
      meals: [
        { slot: 'breakfast', time: '08:00', enabled: true },
        { slot: 'lunch', time: '13:00', enabled: true },
        { slot: 'snack', time: '16:00', enabled: true },
        { slot: 'dinner', time: '19:30', enabled: true },
        { slot: 'evening_snack', time: '21:00', enabled: false },
      ],
    },
    avatar: {
      sexBase: 'f',
      skinTone: 3,
      bodyShape: 'C',
      clothing: 'relaxed',
      hijab: false,
      hair: 1,
    },
    analyticsConsent: false,
    personalisationConsent: true,
    notificationPrefs: { meals: true, water: true, weighIn: true, streak: true },
  };
}

// ---------- avatar base (B13, derived from B2 sex — Imran, 15 Dec 2026) ----------
// B13 has no Female/Male toggle: the base follows the sex chosen on B2.
// "Prefer not to say" (unspecified) keeps whatever base the draft already
// has (fresh drafts default to 'f') and shows no toggle either.
export type AvatarBase = AvatarConfig['sexBase'];

export function avatarBaseForSex(
  sexForCalc: SexForCalc | null,
  currentBase: AvatarBase = 'f',
): AvatarBase {
  if (sexForCalc === 'male') return 'm';
  if (sexForCalc === 'female') return 'f';
  return currentBase;
}

/** Hijab is only offered for the female base. */
export function hijabAvailable(sexForCalc: SexForCalc | null, avatar: AvatarConfig): boolean {
  return avatarBaseForSex(sexForCalc, avatar.sexBase) === 'f';
}

/**
 * Make an avatar config consistent with the B2 sex answer: base derived
 * from sex, hijab cleared for the male base, hair clamped to the option
 * range. Safe on old saved configs (unknown/missing fields fall back to
 * defaults instead of crashing resume).
 */
export function normalizeAvatarForSex(
  avatar: Partial<AvatarConfig> | null | undefined,
  sexForCalc: SexForCalc | null,
): AvatarConfig {
  const fallback = defaultDraft().avatar;
  const merged: AvatarConfig = { ...fallback, ...(avatar ?? {}) };
  const sexBase = avatarBaseForSex(sexForCalc, merged.sexBase === 'm' ? 'm' : 'f');
  return {
    ...merged,
    sexBase,
    hijab: sexBase === 'f' ? Boolean(merged.hijab) : false,
    hair: Math.min(5, Math.max(0, Math.round(merged.hair ?? fallback.hair))),
  };
}

/** Draft with its avatar normalised against its own B2 sex answer. */
export function normalizeDraftAvatar(draft: OnboardingDraft): OnboardingDraft {
  return { ...draft, avatar: normalizeAvatarForSex(draft.avatar, draft.sexForCalc) };
}

/** The six B13 hair styles (Stitch face…face_6), index = avatar.hair. */
export const HAIR_STYLES = ['Bald', 'Buzz cut', 'Short', 'Curly', 'Wavy', 'Long'] as const;

// ---------- unit conversions (display only; storage is metric) ----------
export const kgToLb = (kg: number): number => Math.round(kg * 2.20462 * 10) / 10;
export const lbToKg = (lb: number): number => Math.round((lb / 2.20462) * 10) / 10;
export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalIn = cm / 2.54;
  const ft = Math.floor(totalIn / 12);
  return { ft, inches: Math.round(totalIn - ft * 12) };
}
export const ftInToCm = (ft: number, inches: number): number =>
  Math.round((ft * 12 + inches) * 2.54);

// ---------- safety-aware derived values ----------
export function isPregnant(draft: OnboardingDraft): boolean {
  return draft.healthFlags.includes('pregnant_or_breastfeeding');
}

/** Goal after hard safety rules: pregnancy turns "lose" into maintain (§7.3). */
export function effectiveGoalType(draft: OnboardingDraft): GoalType | null {
  if (!draft.goalType) return null;
  if (isPregnant(draft) && draft.goalType === 'lose') return 'maintain';
  return draft.goalType;
}

export function draftBmi(draft: OnboardingDraft): number | null {
  if (draft.weightKg == null || draft.heightCm == null) return null;
  return bmi(draft.weightKg, draft.heightCm);
}

/** True when "lose" must be unavailable: BMI < 18.5 (§7.3, B7). */
export function loseBlockedUnderweight(draft: OnboardingDraft): boolean {
  const value = draftBmi(draft);
  return value != null && value < 18.5 && effectiveGoalType(draft) === 'lose';
}

export function suggestedTargetKg(draft: OnboardingDraft): number | null {
  if (draft.weightKg == null || draft.heightCm == null) return null;
  const goal = effectiveGoalType(draft);
  const healthy = healthyRangeKg(draft.heightCm);
  if (goal === 'lose') {
    const tenPercent = Math.round(draft.weightKg * 0.9);
    return Math.max(healthy.minKg, Math.min(tenPercent, draft.weightKg - 1));
  }
  if (goal === 'gain') return draft.weightKg + 5;
  return draft.weightKg;
}

/** Pace options offered on B8, capped at the safe maximum. */
export function paceOptions(draft: OnboardingDraft): { pace: number; label: string }[] {
  const goal = effectiveGoalType(draft);
  if ((goal !== 'lose' && goal !== 'gain') || draft.weightKg == null) return [];
  const maxSafe = maxSafePaceKgPerWeek(goal, draft.weightKg);
  const candidates =
    goal === 'lose'
      ? [
          { pace: 0.25, label: 'Gentle' },
          { pace: 0.5, label: 'Steady (recommended)' },
          { pace: Math.round(maxSafe * 100) / 100, label: 'Fastest safe' },
        ]
      : [
          { pace: 0.25, label: 'Steady (recommended)' },
          { pace: 0.5, label: 'Fastest safe' },
        ];
  const seen = new Set<number>();
  return candidates.filter((o) => {
    if (o.pace > maxSafe + 1e-9 || seen.has(o.pace)) return false;
    seen.add(o.pace);
    return true;
  });
}

// ---------- validation ----------
export interface StepValidation {
  ok: boolean;
  errors: string[];
}

const ok: StepValidation = { ok: true, errors: [] };
const fail = (...errors: string[]): StepValidation => ({ ok: false, errors });

export function validateStep(
  draft: OnboardingDraft,
  stepId: OnboardingStepId,
  today: string,
): StepValidation {
  switch (stepId) {
    case 'A1':
    case 'A2':
    case 'B12':
    case 'B13':
    case 'B14':
    case 'B15':
    case 'B18':
      return ok;
    case 'B1':
      return draft.goalType ? ok : fail('Choose a goal to continue.');
    case 'B2': {
      if (!draft.sexForCalc) return fail('Choose an option so we can estimate your energy needs.');
      if (draft.birthYear == null) return fail('Enter your year of birth.');
      const age = ageFromBirthYear(draft.birthYear, today);
      if (age < 18) return fail('Shapeward plans are for adults (18+).');
      if (age > 100) return fail('Check your year of birth.');
      return ok;
    }
    case 'B3': {
      if (draft.heightCm == null || draft.heightCm < 100 || draft.heightCm > 250)
        return fail('Enter a height between 100 and 250 cm.');
      if (draft.weightKg == null || draft.weightKg < 25 || draft.weightKg > 350)
        return fail('Enter a weight between 25 and 350 kg.');
      return ok;
    }
    case 'B4':
      return draft.activity ? ok : fail('Choose the activity level closest to your week.');
    case 'B5':
      return ok; // all optional
    case 'B6':
      return draft.healthConsent
        ? ok
        : fail('Please tick the consent box so we can use your answers to build your plan.');
    case 'B7':
      return loseBlockedUnderweight(draft)
        ? fail('A weight-loss goal is not available below a healthy BMI. Choose maintain or gain.')
        : ok;
    case 'B8': {
      const goal = effectiveGoalType(draft);
      if (goal === 'maintain' || goal === 'lean_muscle') return ok;
      if (draft.targetWeightKg == null || draft.weightKg == null || draft.heightCm == null)
        return fail('Choose a target weight.');
      const healthy = healthyRangeKg(draft.heightCm);
      if (goal === 'lose') {
        if (draft.targetWeightKg < healthy.minKg)
          return fail(
            `That target is below your healthy range (${healthy.minKg}–${healthy.maxKg} kg), so it is not selectable.`,
          );
        if (draft.targetWeightKg >= draft.weightKg)
          return fail(
            'Your target is the same as or above your current weight — pick a lower target, or change your goal.',
          );
      }
      if (goal === 'gain' && draft.targetWeightKg <= draft.weightKg)
        return fail(
          'Your target is the same as or below your current weight — pick a higher target, or change your goal.',
        );
      // Timeframe/pace lives on this same screen (Stitch B8; B9 is its
      // unsafe guardrail state): an unsafe pace blocks Continue here, with
      // the guardrail card + safe-date suggestion shown inline.
      const result = computeOnboardingPlan(draft, today);
      if (!result) return fail('Finish the earlier steps first.');
      return result.ok ? ok : fail(result.message);
    }
    case 'B10':
      return draft.dietStyle ? ok : fail('Choose an eating style.');
    case 'B11':
      return draft.schedule.meals.some((m) => m.enabled)
        ? ok
        : fail('Keep at least one meal switched on.');
    case 'B16': {
      const result = computeOnboardingPlan(draft, today);
      return result?.ok ? ok : fail('Your plan needs a quick fix in the earlier steps.');
    }
    case 'B17':
      return ok; // account form validates itself
    default:
      return ok;
  }
}

/** First step (in flow order) that is not yet valid — used to resume a draft. */
export function firstIncompleteStep(draft: OnboardingDraft, today: string): OnboardingStepId {
  for (const step of ONBOARDING_STEPS) {
    if (step === 'B17' || step === 'B18') continue;
    if (!validateStep(draft, step, today).ok) return step;
  }
  return 'B17';
}

// ---------- plan computation (delegates all formulas to §7) ----------
export function draftToProfileInput(draft: OnboardingDraft): ProfileInput | null {
  const goal = effectiveGoalType(draft);
  if (
    !goal ||
    !draft.sexForCalc ||
    draft.birthYear == null ||
    draft.heightCm == null ||
    draft.weightKg == null ||
    !draft.activity
  ) {
    return null;
  }
  return {
    birthYear: draft.birthYear,
    sexForCalc: draft.sexForCalc,
    heightCm: draft.heightCm,
    currentWeightKg: draft.weightKg,
    activity: draft.activity,
    goalType: goal,
    // B8 (target + pace) comes before B10 (diet style); preview with balanced until chosen.
    dietStyle: draft.dietStyle ?? 'balanced',
    healthFlags: draft.healthFlags,
  };
}

export function computeOnboardingPlan(
  draft: OnboardingDraft,
  startDate: string,
): PlanResult | null {
  const input = draftToProfileInput(draft);
  if (!input || draft.weightKg == null) return null;
  const goal = input.goalType;
  const targetWeightKg =
    goal === 'maintain' || goal === 'lean_muscle'
      ? draft.weightKg
      : (draft.targetWeightKg ?? suggestedTargetKg(draft) ?? draft.weightKg);

  let requestedDate = draft.requestedDate ?? undefined;
  if (!requestedDate && draft.paceKgPerWeek && draft.paceKgPerWeek > 0) {
    const kg = Math.abs(draft.weightKg - targetWeightKg);
    if (kg > 0) requestedDate = addDays(startDate, Math.ceil((kg / draft.paceKgPerWeek) * 7));
  }
  const result = buildPlan(input, { targetWeightKg, startDate, requestedDate });
  if (result.ok && isPregnant(draft) && draft.goalType === 'lose') {
    result.notes.push('pregnancy_maintain_doctor_note');
  }
  return result;
}

/** Weeks from start to goal at the plan pace (for B8/B14 copy). */
export function planWeeks(plan: Plan): number {
  return Math.max(0, Math.round(diffDays(plan.startDate, plan.goalDate) / 7));
}

// ---------- Supabase profiles row mapping (migration 20261215000000) ----------
export interface ProfileRow {
  id: string;
  display_name: string | null;
  time_zone: string;
  units: { weight: 'kg' | 'lb'; height: 'cm' | 'ftin'; water: 'ml' };
  profile: Record<string, unknown>;
  plan: Plan;
  avatar: AvatarConfig;
  consents: { healthData: string; analytics: boolean; personalisation: boolean };
  notification_prefs: OnboardingDraft['notificationPrefs'];
  updated_at: string;
}

export function draftToProfileRow(
  draft: OnboardingDraft,
  plan: Plan,
  opts: { userId: string; timeZone: string; nowIso: string },
): ProfileRow {
  return {
    id: opts.userId,
    display_name: draft.displayName.trim() || null,
    time_zone: opts.timeZone,
    units: { weight: draft.weightUnit, height: draft.heightUnit, water: 'ml' },
    profile: {
      birthYear: draft.birthYear,
      sexForCalc: draft.sexForCalc,
      heightCm: draft.heightCm,
      startWeightKg: draft.weightKg,
      activity: draft.activity,
      goalType: effectiveGoalType(draft),
      requestedGoalType: draft.goalType,
      dietPrefs: draft.dietPrefs,
      allergens: draft.allergens,
      dislikes: draft.dislikes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      healthFlags: draft.healthFlags,
      dietStyle: draft.dietStyle,
      schedule: draft.schedule,
    },
    plan,
    avatar: normalizeAvatarForSex(draft.avatar, draft.sexForCalc),
    consents: {
      healthData: opts.nowIso,
      analytics: draft.analyticsConsent,
      personalisation: draft.personalisationConsent,
    },
    notification_prefs: draft.notificationPrefs,
    updated_at: opts.nowIso,
  };
}
