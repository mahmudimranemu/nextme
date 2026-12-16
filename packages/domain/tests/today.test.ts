import { describe, expect, it } from 'vitest';
import {
  computeDayTotals,
  computeReminderPlan,
  deriveDayState,
  mutationKeys,
  queueReducer,
  scaleEntryPortion,
  streakFromLogDates,
  type FoodLogEntry,
  type PendingMutation,
  type Plan,
} from '../src/index.js';

const plan: Plan = {
  targetWeightKg: 72,
  startDate: '2027-01-04',
  paceKgPerWeek: 0.5,
  dailyKcal: 1900,
  macros: { proteinG: 119, carbsG: 214, fatG: 63, fibreG: 27 },
  waterMl: 2750,
  waterGlasses: 11,
  goalDate: '2027-06-21',
  version: 1,
};

function entry(partial: Partial<FoodLogEntry>): FoodLogEntry {
  return {
    id: 'log-1',
    date: '2027-01-04',
    slot: 'lunch',
    source: 'suggested',
    items: [
      {
        name: 'Chicken shawarma bowl',
        portion: 'M',
        kcalLow: 520,
        kcalHigh: 580,
        kcal: 540,
        proteinG: 38,
        carbsG: 52,
        fatG: 18,
        fibreG: 7,
        confidence: 'medium',
      },
    ],
    totalKcal: 540,
    createdAt: '2027-01-04T13:12:00.000Z',
    ...partial,
  };
}

describe('day totals + portion scaling (D6)', () => {
  it('totals show left, never negative; overBy separate', () => {
    const totals = computeDayTotals([entry({})], 1250, plan);
    expect(totals.kcalLeft).toBe(1360);
    expect(totals.proteinLeftG).toBe(81);
    expect(totals.glassesDrunk).toBe(5);
    expect(totals.glassesLeft).toBe(6);
    const over = computeDayTotals(
      [entry({ totalKcal: 2080, items: [{ ...entry({}).items[0]!, kcal: 2080 }] })],
      0,
      plan,
    );
    expect(over.kcalLeft).toBe(0);
    expect(over.overBy).toBe(180);
  });
  it('portion S/L scale kcal and macros by 0.7 / 1.4', () => {
    expect(scaleEntryPortion(entry({}), 'S').totalKcal).toBe(378);
    expect(scaleEntryPortion(entry({}), 'L').totalKcal).toBe(756);
    expect(scaleEntryPortion(entry({}), 'L').items[0]?.proteinG).toBe(53.2);
    // Scaling back from L to M returns to the original.
    const large = scaleEntryPortion(entry({}), 'L');
    expect(scaleEntryPortion(large, 'M').totalKcal).toBe(540);
  });
});

describe('day state derivation (C1–C4)', () => {
  const base = {
    date: '2027-01-04',
    planStartDate: '2027-01-04',
    enabledSlots: ['breakfast', 'lunch', 'snack', 'dinner'] as const,
    loggedSlots: [] as never[],
    totals: { kcalEaten: 0, overBy: 0 },
    waterMl: 0,
    nowMinutes: 8 * 60,
    lastSlotMinutes: 19 * 60 + 30,
  };
  it('C1 day 1 morning: start date, nothing logged', () => {
    expect(deriveDayState({ ...base, enabledSlots: [...base.enabledSlots] })).toBe('day1');
  });
  it('C2 main: some logged, meals remain', () => {
    expect(
      deriveDayState({
        ...base,
        enabledSlots: [...base.enabledSlots],
        loggedSlots: ['breakfast'],
        totals: { kcalEaten: 380, overBy: 0 },
        waterMl: 500,
        nowMinutes: 13 * 60,
      }),
    ).toBe('main');
  });
  it('C3 complete: every enabled slot logged', () => {
    expect(
      deriveDayState({
        ...base,
        enabledSlots: [...base.enabledSlots],
        loggedSlots: ['breakfast', 'lunch', 'snack', 'dinner'],
        totals: { kcalEaten: 1860, overBy: 0 },
        waterMl: 2000,
        nowMinutes: 20 * 60,
      }),
    ).toBe('complete');
  });
  it('C4 over: over target in the evening, even if a slot remains', () => {
    expect(
      deriveDayState({
        ...base,
        enabledSlots: [...base.enabledSlots],
        loggedSlots: ['breakfast', 'lunch', 'dinner'],
        totals: { kcalEaten: 2080, overBy: 180 },
        waterMl: 1500,
        nowMinutes: 20 * 60,
      }),
    ).toBe('over');
  });
  it('over at lunch is still main (kind, not punished early)', () => {
    expect(
      deriveDayState({
        ...base,
        enabledSlots: [...base.enabledSlots],
        loggedSlots: ['breakfast', 'lunch'],
        totals: { kcalEaten: 1950, overBy: 50 },
        waterMl: 750,
        nowMinutes: 13 * 60,
      }),
    ).toBe('main');
  });
});

describe('streak from log dates (§7.7)', () => {
  it('run ending today counts; best is longest run', () => {
    const s = streakFromLogDates(
      ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06'],
      '2027-01-06',
    );
    expect(s).toEqual({ current: 2, best: 3, lastLoggedDate: '2027-01-06' });
  });
  it('yesterday keeps streak alive until today is logged', () => {
    const s = streakFromLogDates(['2027-01-04', '2027-01-05'], '2027-01-06');
    expect(s.current).toBe(2);
  });
  it('gap of 2+ days resets current to 0, best kept', () => {
    const s = streakFromLogDates(['2027-01-01', '2027-01-02'], '2027-01-06');
    expect(s).toEqual({ current: 0, best: 2, lastLoggedDate: '2027-01-02' });
  });
  it('across month/year boundary and duplicates', () => {
    const s = streakFromLogDates(
      ['2026-12-31', '2027-01-01', '2027-01-01'],
      '2027-01-01',
    );
    expect(s.current).toBe(2);
  });
});

describe('reminder plan (§11.2)', () => {
  const input = {
    prefs: { meals: true, water: true, weighIn: true, streak: true },
    schedule: [
      { slot: 'breakfast' as const, time: '08:00', enabled: true },
      { slot: 'lunch' as const, time: '13:00', enabled: true },
      { slot: 'snack' as const, time: '16:30', enabled: true },
      { slot: 'dinner' as const, time: '19:30', enabled: true },
    ],
    wake: '07:00',
    sleep: '23:00',
    loggedSlotsToday: ['breakfast' as const],
    anythingLoggedToday: true,
    waterMlToday: 250,
    waterTargetMl: 2750,
    nowMinutes: 9 * 60,
    todayWeekday: 1, // Monday
  };
  it('skips logged meal today, keeps future days, no streak reminder once logged', () => {
    const planReminders = computeReminderPlan(input);
    const todayMeals = planReminders.filter((r) => r.channel === 'meals' && r.dayOffset === 0);
    expect(todayMeals.map((r) => r.id)).not.toContain('shapeward-meal-breakfast-0');
    expect(todayMeals.map((r) => r.id)).toContain('shapeward-meal-lunch-0');
    expect(planReminders.some((r) => r.id === 'shapeward-meal-breakfast-1')).toBe(true);
    expect(planReminders.some((r) => r.channel === 'streak')).toBe(false);
  });
  it('water nudges only when behind pacing; weigh-in Mon/Thu only', () => {
    const behind = computeReminderPlan(input);
    expect(behind.filter((r) => r.channel === 'water').length).toBeGreaterThan(0);
    const onTrack = computeReminderPlan({ ...input, waterMlToday: 2750 });
    expect(onTrack.filter((r) => r.channel === 'water')).toEqual([]);
    const weighDays = behind.filter((r) => r.channel === 'weighin').map((r) => r.dayOffset);
    // Today is Monday: Mon (0) already passed 07:15 at 09:00, so Thu (3) is next.
    expect(weighDays).toEqual([3]);
  });
  it('streak reminder at 21:00 when nothing logged; quiet hours respected', () => {
    const planReminders = computeReminderPlan({
      ...input,
      anythingLoggedToday: false,
      loggedSlotsToday: [],
      sleep: '21:30',
      prefs: { ...input.prefs, streakTime: '21:00' },
    });
    expect(planReminders.some((r) => r.channel === 'streak' && r.hour === 21)).toBe(true);
    const quiet = computeReminderPlan({
      ...input,
      anythingLoggedToday: false,
      sleep: '20:30', // 21:00 streak falls in quiet hours
    });
    expect(quiet.some((r) => r.channel === 'streak')).toBe(false);
  });
  it('per-slot meal toggle off removes that slot every day', () => {
    const planReminders = computeReminderPlan({
      ...input,
      prefs: { ...input.prefs, mealSlots: { snack: false } },
    });
    expect(planReminders.some((r) => r.id.startsWith('shapeward-meal-snack'))).toBe(false);
  });
});

describe('offline queue reducer', () => {
  const day = (attempts = 0): PendingMutation => ({
    key: mutationKeys.day('2027-01-04'),
    kind: 'upsert_day',
    date: '2027-01-04',
    attempts,
  });
  it('enqueue dedupes by key, latest wins', () => {
    const q = queueReducer(queueReducer([], { type: 'enqueue', mutation: day() }), {
      type: 'enqueue',
      mutation: day(),
    });
    expect(q).toHaveLength(1);
  });
  it('delete replaces pending upsert of same log and vice versa', () => {
    const upsert: PendingMutation = {
      key: mutationKeys.foodLog('log-1'),
      kind: 'upsert_food_log',
      entry: entry({}),
      attempts: 0,
    };
    const del: PendingMutation = {
      key: mutationKeys.foodLog('log-1'),
      kind: 'delete_food_log',
      id: 'log-1',
      date: '2027-01-04',
      attempts: 0,
    };
    const q1 = queueReducer([upsert], { type: 'enqueue', mutation: del });
    expect(q1).toEqual([del]);
    const q2 = queueReducer(q1, { type: 'enqueue', mutation: upsert });
    expect(q2).toEqual([upsert]);
  });
  it('ack removes, fail keeps with attempts+1 (nothing lost)', () => {
    const q = [day()];
    expect(queueReducer(q, { type: 'ack', key: day().key })).toEqual([]);
    expect(queueReducer(q, { type: 'fail', key: day().key })[0]?.attempts).toBe(1);
  });
});
