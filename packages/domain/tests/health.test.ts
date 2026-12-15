import { describe, expect, it } from 'vitest';
import {
  bmi,
  bmiBand,
  bmr,
  buildPlan,
  healthyRangeKg,
  localDateString,
  macrosFor,
  maxSafePaceKgPerWeek,
  mealBudgets,
  redistributeRemaining,
  requestedPaceKgPerWeek,
  streakDayCounts,
  tdee,
  tdeeDisplay,
  updateStreak,
  waterPacing,
  waterTarget,
} from '../src/index.js';
import type { ProfileInput } from '../src/index.js';

// §16.1 Sample user Sam: male, 32, 175 cm, 84 kg, light, lose to 72 kg, start 2027-01-04.
const sam: ProfileInput = {
  birthYear: 1995, // 32 in 2027
  sexForCalc: 'male',
  heightCm: 175,
  currentWeightKg: 84,
  activity: 'light',
  goalType: 'lose',
  dietStyle: 'balanced',
};

describe('§16.1 Sam test vectors', () => {
  it('BMI 27.4 Overweight, healthy range 57–76', () => {
    expect(Math.round(bmi(84, 175) * 10) / 10).toBe(27.4);
    expect(bmiBand(bmi(84, 175))).toBe('overweight');
    expect(healthyRangeKg(175)).toEqual({ minKg: 57, maxKg: 76 });
  });
  it('BMR 1778.75, TDEE display 2450', () => {
    const value = bmr({ sexForCalc: 'male', weightKg: 84, heightCm: 175, age: 32 });
    expect(value).toBeCloseTo(1778.75, 5);
    expect(tdee(value, 'light')).toBeCloseTo(2445.8, 1);
    expect(tdeeDisplay(value, 'light')).toBe(2450);
  });
  it('maxSafePace 0.84, dailyKcal 1900, goalDate 2027-06-21', () => {
    expect(maxSafePaceKgPerWeek('lose', 84)).toBeCloseTo(0.84, 5);
    const result = buildPlan(sam, { targetWeightKg: 72, startDate: '2027-01-04' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.paceKgPerWeek).toBe(0.5);
    expect(result.plan.dailyKcal).toBe(1900);
    expect(result.plan.goalDate).toBe('2027-06-21');
  });
  it('unsafe: 72 kg by 2027-02-15 is 2.0 kg/week → blocked with safe suggestion', () => {
    expect(requestedPaceKgPerWeek(84, 72, '2027-01-04', '2027-02-15')).toBeCloseTo(2.0, 5);
    const result = buildPlan(sam, {
      targetWeightKg: 72,
      startDate: '2027-01-04',
      requestedDate: '2027-02-15',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unsafe_pace');
    expect(result.suggestedGoalDate).toBe('2027-06-21');
  });
  it('water 2750 ml / 11 glasses', () => {
    expect(waterTarget(84)).toEqual({ waterMl: 2750, waterGlasses: 11 });
  });
  it('macros balanced 1900: P119 C214 F63 fibre27', () => {
    expect(macrosFor(1900, 'balanced', 84)).toEqual({
      proteinG: 119,
      carbsG: 214,
      fatG: 63,
      fibreG: 27,
    });
  });
});

describe('§16.1 extra safety cases', () => {
  it('kcal floor applies for small sedentary female (52 kg, 158 cm, 45 y)', () => {
    const result = buildPlan(
      {
        birthYear: 1982,
        sexForCalc: 'female',
        heightCm: 158,
        currentWeightKg: 52,
        activity: 'sedentary',
        goalType: 'lose',
        dietStyle: 'balanced',
      },
      { targetWeightKg: 50, startDate: '2027-01-04' },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.dailyKcal).toBe(1200);
    expect(result.notes).toContain('kcal_floor_applied');
    expect(result.plan.paceKgPerWeek).toBeLessThan(0.5);
  });
  it('BMI < 18.5 disables lose', () => {
    const result = buildPlan(
      { ...sam, currentWeightKg: 52 }, // BMI ~17.0 at 175 cm
      { targetWeightKg: 50, startDate: '2027-01-04' },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('lose_unavailable_underweight');
  });
  it('target below healthy range is blocked', () => {
    const result = buildPlan(sam, { targetWeightKg: 55, startDate: '2027-01-04' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('target_below_healthy_range');
  });
  it('pregnancy forces maintain with doctor note', () => {
    const result = buildPlan(
      { ...sam, sexForCalc: 'female', healthFlags: ['pregnant_or_breastfeeding'] },
      { targetWeightKg: 72, startDate: '2027-01-04' },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.targetWeightKg).toBe(84);
    expect(result.notes).toContain('pregnancy_maintain_doctor_note');
  });
  it('under-18 is blocked', () => {
    const result = buildPlan(
      { ...sam, birthYear: 2012 },
      { targetWeightKg: 72, startDate: '2027-01-04' },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('under_18');
  });
  it('unspecified BMR is the average', () => {
    const male = bmr({ sexForCalc: 'male', weightKg: 70, heightCm: 170, age: 30 });
    const female = bmr({ sexForCalc: 'female', weightKg: 70, heightCm: 170, age: 30 });
    const unspecified = bmr({ sexForCalc: 'unspecified', weightKg: 70, heightCm: 170, age: 30 });
    expect(unspecified).toBeCloseTo((male + female) / 2, 5);
  });
});

describe('water pacing, meal budgets, streak', () => {
  it('water pacing nudges only when behind by more than a glass', () => {
    const behind = waterPacing({
      waterMl: 2000, loggedMl: 250, wake: '07:00', sleep: '23:00', nowMinutes: 15 * 60,
    });
    expect(behind.onTrack).toBe(false);
    expect(behind.glassesLeft).toBe(7);
    const fine = waterPacing({
      waterMl: 2000, loggedMl: 1000, wake: '07:00', sleep: '23:00', nowMinutes: 15 * 60,
    });
    expect(fine.onTrack).toBe(true);
  });
  it('meal budgets split and redistribute; evening snack takes 5 from dinner', () => {
    const budgets = mealBudgets(2000, ['breakfast', 'lunch', 'snack', 'dinner']);
    expect(budgets).toEqual({ breakfast: 500, lunch: 700, snack: 200, dinner: 600 });
    const withEvening = mealBudgets(2000, ['breakfast', 'lunch', 'snack', 'dinner', 'evening_snack']);
    expect(withEvening.dinner).toBe(500);
    expect(withEvening.evening_snack).toBe(100);
    const redistributed = redistributeRemaining(900, ['snack', 'dinner'], [
      'breakfast', 'lunch', 'snack', 'dinner',
    ]);
    expect(redistributed.snack).toBe(225);
    expect(redistributed.dinner).toBe(675);
    // Disabled slots redistribute proportionally.
    const noSnack = mealBudgets(1800, ['breakfast', 'lunch', 'dinner']);
    expect((noSnack.breakfast ?? 0) + (noSnack.lunch ?? 0) + (noSnack.dinner ?? 0)).toBe(1800);
  });
  it('streak across midnight and time zones; over-target never breaks it', () => {
    let s = updateStreak({ current: 0, best: 0, lastLoggedDate: null }, '2027-01-04');
    s = updateStreak(s, '2027-01-05');
    s = updateStreak(s, '2027-01-05'); // same day, no double count
    expect(s.current).toBe(2);
    s = updateStreak(s, '2027-01-07'); // gap resets
    expect(s).toEqual({ current: 1, best: 2, lastLoggedDate: '2027-01-07' });
    expect(streakDayCounts(0, 1)).toBe(true);
    expect(streakDayCounts(0, 0)).toBe(false);
    // 2027-01-04T23:30Z is already 2027-01-05 in Dhaka (UTC+6).
    expect(localDateString(new Date('2027-01-04T23:30:00Z'), 'Asia/Dhaka')).toBe('2027-01-05');
    expect(localDateString(new Date('2027-01-04T23:30:00Z'), 'Europe/London')).toBe('2027-01-04');
  });
});
