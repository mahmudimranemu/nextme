import { describe, expect, it } from 'vitest';
import {
  GUEST_USER_ID,
  accountStepVariant,
  aiRequiresAccount,
  guestMigrationMutations,
  resolveEntryGate,
  shouldSyncToCloud,
  stepAfterGuestChoice,
  type FoodLogEntry,
} from '../src/index.js';

const base = {
  sessionLoading: false,
  hasSession: false,
  accountPlanComplete: 'unknown' as const,
  guestMode: false,
  guestPlanComplete: false,
};

describe('guest entry gate', () => {
  it('guest with a saved local plan goes to Today', () => {
    expect(resolveEntryGate({ ...base, guestMode: true, guestPlanComplete: true })).toBe('today');
  });

  it('guest mid-onboarding resumes onboarding', () => {
    expect(resolveEntryGate({ ...base, guestMode: true })).toBe('onboarding');
  });

  it('signed-out non-guest goes to onboarding', () => {
    expect(resolveEntryGate(base)).toBe('onboarding');
  });

  it('signed-in behaviour is unchanged', () => {
    expect(resolveEntryGate({ ...base, hasSession: true, accountPlanComplete: true })).toBe(
      'today',
    );
    expect(resolveEntryGate({ ...base, hasSession: true, accountPlanComplete: false })).toBe(
      'onboarding',
    );
    expect(resolveEntryGate({ ...base, hasSession: true })).toBe('loading');
    expect(
      resolveEntryGate({
        ...base,
        sessionLoading: true,
        guestMode: true,
        guestPlanComplete: true,
      }),
    ).toBe('loading');
  });
});

describe('guest cloud rules', () => {
  it('never syncs for guests or signed-out users', () => {
    expect(shouldSyncToCloud({ guestMode: true, hasSession: false })).toBe(false);
    expect(shouldSyncToCloud({ guestMode: true, hasSession: true })).toBe(false);
    expect(shouldSyncToCloud({ guestMode: false, hasSession: false })).toBe(false);
    expect(shouldSyncToCloud({ guestMode: false, hasSession: true })).toBe(true);
  });

  it('AI requires an account', () => {
    expect(aiRequiresAccount({ guestMode: true, hasSession: false })).toBe(true);
    expect(aiRequiresAccount({ guestMode: false, hasSession: false })).toBe(true);
    expect(aiRequiresAccount({ guestMode: false, hasSession: true })).toBe(false);
  });

  it('B17 variant: welcome guest gets two-button choice, others full options', () => {
    // Chose "Continue without an account" on Welcome, still onboarding.
    expect(
      accountStepVariant({ guestMode: true, hasSession: false, guestPlanComplete: false }),
    ).toBe('guest_choice');
    // Normal flow (never chose guest).
    expect(
      accountStepVariant({ guestMode: false, hasSession: false, guestPlanComplete: false }),
    ).toBe('full');
    // Completed guest explicitly creating an account from Profile.
    expect(
      accountStepVariant({ guestMode: true, hasSession: false, guestPlanComplete: true }),
    ).toBe('full');
    // Signed in.
    expect(
      accountStepVariant({ guestMode: true, hasSession: true, guestPlanComplete: false }),
    ).toBe('full');
  });

  it('guest choice routing: welcome starts questions, B17 skips to reminders', () => {
    expect(stepAfterGuestChoice('A2')).toBe('B1');
    expect(stepAfterGuestChoice('B17')).toBe('B18');
    expect(GUEST_USER_ID).toBe('guest');
  });
});

describe('guest migration mutations', () => {
  const entry: FoodLogEntry = {
    id: 'log-1',
    date: '2026-12-15',
    slot: 'lunch',
    source: 'suggested',
    items: [],
    totalKcal: 600,
    createdAt: '2026-12-15T07:00:00.000Z',
  };

  it('replays logs, day totals, weigh-ins and favourites; skips empty days', () => {
    const mutations = guestMigrationMutations({
      days: {
        '2026-12-15': { logs: [entry], waterMl: 500 },
        '2026-12-14': { logs: [], waterMl: 0 },
        '2026-12-16': { logs: [], waterMl: 250 },
      },
      weighIns: { '2026-12-15': 83.5 },
      favourites: ['meal-1'],
    });
    expect(mutations.map((m) => m.kind)).toEqual([
      'upsert_food_log',
      'upsert_day',
      'upsert_day',
      'upsert_weigh_in',
      'upsert_favourite',
    ]);
    expect(mutations[0]).toMatchObject({ key: 'food_log:log-1' });
    expect(mutations[2]).toMatchObject({ key: 'day:2026-12-16' });
  });

  it('empty guest data migrates nothing', () => {
    expect(guestMigrationMutations({ days: {}, weighIns: {}, favourites: [] })).toEqual([]);
  });
});
