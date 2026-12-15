import { describe, expect, it } from 'vitest';
import {
  HAIR_STYLES,
  avatarBaseForSex,
  computeOnboardingPlan,
  daysUntil,
  defaultDraft,
  goalWithinHeadline,
  hijabAvailable,
  normalizeAvatarForSex,
  normalizeDraftAvatar,
  draftToProfileRow,
  effectiveGoalType,
  firstIncompleteStep,
  ftInToCm,
  cmToFtIn,
  kgToLb,
  normalizeOnboardingStepId,
  ONBOARDING_STEPS,
  lbToKg,
  paceOptions,
  suggestedTargetKg,
  validateStep,
  type OnboardingDraft,
} from '../src/index.js';

// Sam (§16.1) expressed as a completed onboarding draft:
// male, 32 in 2027, 175 cm, 84 kg, light, lose to 72 kg, balanced.
function samDraft(): OnboardingDraft {
  return {
    ...defaultDraft(),
    goalType: 'lose',
    sexForCalc: 'male',
    birthYear: 1995,
    heightCm: 175,
    weightKg: 84,
    activity: 'light',
    healthConsent: true,
    targetWeightKg: 72,
    paceKgPerWeek: 0.5,
    dietStyle: 'balanced',
  };
}

describe('M2 onboarding plan path matches §16.1 Sam vectors', () => {
  it('dailyKcal 1900, pace 0.5, goalDate 2027-06-21, water 2750/11, macros P119 C214 F63 fibre 27', () => {
    const result = computeOnboardingPlan(samDraft(), '2027-01-04');
    expect(result?.ok).toBe(true);
    if (!result?.ok) return;
    expect(result.plan.dailyKcal).toBe(1900);
    expect(result.plan.paceKgPerWeek).toBe(0.5);
    expect(result.plan.goalDate).toBe('2027-06-21');
    expect(result.plan.waterMl).toBe(2750);
    expect(result.plan.waterGlasses).toBe(11);
    expect(result.plan.macros).toEqual({ proteinG: 119, carbsG: 214, fatG: 63, fibreG: 27 });
  });

  it('unsafe requested date (72 kg by 2027-02-15) blocks B8 with a safe suggestion', () => {
    const draft = { ...samDraft(), paceKgPerWeek: null, requestedDate: '2027-02-15' };
    const result = computeOnboardingPlan(draft, '2027-01-04');
    expect(result?.ok).toBe(false);
    if (result?.ok !== false) return;
    expect(result.reason).toBe('unsafe_pace');
    expect(result.suggestedGoalDate).toBe('2027-06-21');
    expect(validateStep(draft, 'B8', '2027-01-04').ok).toBe(false);
  });

  it('Set your target is a single step: B8 then B10, no duplicate B9 step', () => {
    expect(ONBOARDING_STEPS).not.toContain('B9');
    const b8 = ONBOARDING_STEPS.indexOf('B8');
    expect(ONBOARDING_STEPS[b8 - 1]).toBe('B7');
    expect(ONBOARDING_STEPS[b8 + 1]).toBe('B10');
    // Safe pace passes B8 in one go (no second target screen).
    expect(validateStep(samDraft(), 'B8', '2027-01-04').ok).toBe(true);
  });

  it('drafts saved on the old duplicate B9 step resume on B8', () => {
    expect(normalizeOnboardingStepId('B9')).toBe('B8');
    expect(normalizeOnboardingStepId('B10')).toBe('B10');
    expect(normalizeOnboardingStepId('nonsense')).toBe('A1');
    expect(normalizeOnboardingStepId(undefined)).toBe('A1');
  });

  it('pace options are capped at maxSafePace 0.84 for Sam', () => {
    const options = paceOptions(samDraft());
    expect(options.map((o) => o.pace)).toEqual([0.25, 0.5, 0.84]);
  });
});

describe('M2 safety rules in validation', () => {
  it('under-18 is blocked on B2', () => {
    const draft = { ...samDraft(), birthYear: 2012 };
    expect(validateStep(draft, 'B2', '2027-01-04').ok).toBe(false);
  });

  it('pregnancy turns lose into maintain and the plan holds weight', () => {
    const draft = { ...samDraft(), healthFlags: ['pregnant_or_breastfeeding' as const] };
    expect(effectiveGoalType(draft)).toBe('maintain');
    const result = computeOnboardingPlan(draft, '2027-01-04');
    expect(result?.ok).toBe(true);
    if (!result?.ok) return;
    expect(result.plan.targetWeightKg).toBe(84);
    expect(result.plan.paceKgPerWeek).toBe(0);
    expect(result.notes).toContain('pregnancy_maintain_doctor_note');
  });

  it('BMI < 18.5 blocks lose on B7', () => {
    const draft = { ...samDraft(), weightKg: 52, targetWeightKg: 48 };
    expect(validateStep(draft, 'B7', '2027-01-04').ok).toBe(false);
  });

  it('target below healthy range is blocked on B8 with the range in the message', () => {
    const draft = { ...samDraft(), targetWeightKg: 50 };
    const v = validateStep(draft, 'B8', '2027-01-04');
    expect(v.ok).toBe(false);
    expect(v.errors[0]).toContain('57–76');
  });

  it('health consent is required on B6', () => {
    const draft = { ...samDraft(), healthConsent: false };
    expect(validateStep(draft, 'B6', '2027-01-04').ok).toBe(false);
  });

  it('suggested target for Sam is within the healthy range and below current', () => {
    const target = suggestedTargetKg(samDraft());
    expect(target).toBe(76); // 10% of 84 = 75.6 → 76
  });
});

describe('M2 draft helpers', () => {
  it('unit conversions round-trip', () => {
    expect(lbToKg(kgToLb(84))).toBeCloseTo(84, 0);
    expect(cmToFtIn(175)).toEqual({ ft: 5, inches: 9 });
    expect(ftInToCm(5, 9)).toBe(175);
  });

  it('firstIncompleteStep resumes at B1 for a fresh draft, B17 when complete', () => {
    expect(firstIncompleteStep(defaultDraft(), '2027-01-04')).toBe('B1');
    expect(firstIncompleteStep(samDraft(), '2027-01-04')).toBe('B17');
  });

  it('profile row mapping matches the profiles table shape', () => {
    const draft = { ...samDraft(), displayName: ' Sam ', dietPrefs: ['halal' as const] };
    const result = computeOnboardingPlan(draft, '2027-01-04');
    if (!result?.ok) throw new Error('plan should compute');
    const row = draftToProfileRow(draft, result.plan, {
      userId: 'user-1',
      timeZone: 'Europe/London',
      nowIso: '2027-01-04T09:00:00.000Z',
    });
    expect(row.id).toBe('user-1');
    expect(row.display_name).toBe('Sam');
    expect(row.plan.dailyKcal).toBe(1900);
    expect(row.profile).toMatchObject({
      startWeightKg: 84,
      goalType: 'lose',
      dietPrefs: ['halal'],
    });
    expect(row.consents.healthData).toBe('2027-01-04T09:00:00.000Z');
  });
});

describe('B13 avatar base derives from B2 sex (no toggle)', () => {
  it('male → m, female → f, unspecified keeps current base', () => {
    expect(avatarBaseForSex('male')).toBe('m');
    expect(avatarBaseForSex('female')).toBe('f');
    expect(avatarBaseForSex('unspecified', 'm')).toBe('m');
    expect(avatarBaseForSex('unspecified', 'f')).toBe('f');
    expect(avatarBaseForSex(null)).toBe('f');
  });

  it('hijab only available for female base; cleared when sex changes to male', () => {
    const female = { ...defaultDraft().avatar, sexBase: 'f' as const, hijab: true };
    expect(hijabAvailable('female', female)).toBe(true);
    expect(hijabAvailable('male', female)).toBe(false);
    const asMale = normalizeAvatarForSex(female, 'male');
    expect(asMale.sexBase).toBe('m');
    expect(asMale.hijab).toBe(false);
    const backToFemale = normalizeAvatarForSex(asMale, 'female');
    expect(backToFemale.sexBase).toBe('f');
    expect(backToFemale.hijab).toBe(false); // not silently re-enabled
  });

  it('old saved configs normalise without crashing; hair clamped', () => {
    expect(normalizeAvatarForSex(undefined, 'male').sexBase).toBe('m');
    expect(normalizeAvatarForSex({ hair: 99 }, 'female').hair).toBe(5);
    expect(normalizeAvatarForSex({ hair: -2 }, 'female').hair).toBe(0);
    const draft = normalizeDraftAvatar({
      ...samDraft(),
      avatar: { ...defaultDraft().avatar, sexBase: 'f', hijab: true },
    });
    expect(draft.avatar).toMatchObject({ sexBase: 'm', hijab: false });
  });

  it('six distinct named hair styles', () => {
    expect(HAIR_STYLES).toHaveLength(6);
    expect(new Set(HAIR_STYLES).size).toBe(6);
  });
});

describe('days-based goal copy (build your future day by day)', () => {
  it('counts whole days from today to goal date, never negative', () => {
    expect(daysUntil('2026-12-15', '2027-04-20')).toBe(126);
    expect(daysUntil('2026-12-15', '2026-12-16')).toBe(1);
    expect(daysUntil('2026-12-15', '2026-12-15')).toBe(0);
    expect(daysUntil('2026-12-15', '2026-12-01')).toBe(0);
  });

  it('headline wording for many / one / zero days', () => {
    expect(goalWithinHeadline(126)).toBe(
      "At a healthy pace, you'll reach your goal within 126 days.",
    );
    expect(goalWithinHeadline(1)).toBe(
      "At a healthy pace, you'll reach your goal within 1 day.",
    );
    expect(goalWithinHeadline(0)).toBe(
      "At a healthy pace, you'll reach your goal today.",
    );
  });
});
