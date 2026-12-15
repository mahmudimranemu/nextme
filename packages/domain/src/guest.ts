import type { OnboardingStepId } from './onboarding.js';
import { mutationKeys, type FoodLogEntry, type PendingMutation } from './today.js';

// Guest mode (Imran, 15 Dec 2026): the app is fully usable without an
// account. Guest data lives only on the phone — no Supabase reads/writes,
// no cloud sync — until the user creates an account, at which point the
// local profile/plan/logs migrate up (see guestMigrationMutations).

/** Local-only identity for guest data in the on-device stores. */
export const GUEST_USER_ID = 'guest';

export interface EntryGateInput {
  sessionLoading: boolean;
  hasSession: boolean;
  /** Signed-in user has a saved plan (locally known or fetched). */
  accountPlanComplete: boolean | 'unknown';
  guestMode: boolean;
  /** Guest finished onboarding and saved a local plan. */
  guestPlanComplete: boolean;
}

export type EntryGate = 'loading' | 'today' | 'onboarding';

/**
 * Where the app entry sends the user. Signed-in behaviour is unchanged;
 * a guest with a saved local plan goes straight to Today, a guest
 * mid-onboarding resumes the draft.
 */
export function resolveEntryGate(input: EntryGateInput): EntryGate {
  if (input.sessionLoading) return 'loading';
  if (input.hasSession) {
    if (input.accountPlanComplete === 'unknown') return 'loading';
    return input.accountPlanComplete ? 'today' : 'onboarding';
  }
  if (input.guestMode && input.guestPlanComplete) return 'today';
  return 'onboarding';
}

/** Cloud sync only ever runs for a real signed-in account, never guests. */
export function shouldSyncToCloud(input: { guestMode: boolean; hasSession: boolean }): boolean {
  return input.hasSession && !input.guestMode;
}

/**
 * Where "Continue without an account" leads: from Welcome it starts the
 * questions; from the account step (B17) it skips straight to reminders.
 */
export function stepAfterGuestChoice(from: OnboardingStepId): OnboardingStepId {
  return from === 'B17' ? 'B18' : 'B1';
}

export type AccountStepVariant = 'guest_choice' | 'full';

/**
 * Which B17 account screen to show (Imran, 15 Dec 2026). A user who chose
 * "Continue without an account" on Welcome and is still mid-onboarding gets
 * the simple two-button choice ("Start your journey" / "Create a free
 * account"). Everyone else — normal flow, signed-in, or a completed guest
 * who explicitly tapped "Create account" in Profile — gets the full
 * sign-up/sign-in options screen.
 */
export function accountStepVariant(input: {
  guestMode: boolean;
  hasSession: boolean;
  /** Guest already finished onboarding and saved a local plan. */
  guestPlanComplete: boolean;
}): AccountStepVariant {
  return input.guestMode && !input.hasSession && !input.guestPlanComplete ? 'guest_choice' : 'full';
}

/** AI logging/menu scan run on per-user server quota, so they need an account. */
export function aiRequiresAccount(input: { guestMode: boolean; hasSession: boolean }): boolean {
  return !input.hasSession || input.guestMode;
}

export interface GuestLocalData {
  days: Record<string, { logs: FoodLogEntry[]; waterMl: number }>;
  weighIns: Record<string, number>;
  favourites: string[];
}

/**
 * Mutations that replay a guest's local data into a new account through
 * the existing offline queue (idempotent upserts). Food logs first, then
 * day totals, weigh-ins and favourites. Empty days are skipped.
 */
export function guestMigrationMutations(data: GuestLocalData): PendingMutation[] {
  const mutations: PendingMutation[] = [];
  for (const date of Object.keys(data.days).sort()) {
    const day = data.days[date];
    if (!day || (day.logs.length === 0 && day.waterMl <= 0)) continue;
    for (const entry of day.logs) {
      mutations.push({
        key: mutationKeys.foodLog(entry.id),
        kind: 'upsert_food_log',
        entry,
        attempts: 0,
      });
    }
    mutations.push({
      key: mutationKeys.day(date),
      kind: 'upsert_day',
      date,
      attempts: 0,
    });
  }
  for (const date of Object.keys(data.weighIns).sort()) {
    const weightKg = data.weighIns[date];
    if (weightKg == null) continue;
    mutations.push({
      key: mutationKeys.weighIn(date),
      kind: 'upsert_weigh_in',
      date,
      weightKg,
      attempts: 0,
    });
  }
  for (const itemId of data.favourites) {
    mutations.push({
      key: mutationKeys.favourite(itemId),
      kind: 'upsert_favourite',
      itemType: 'meal',
      itemId,
      payload: {},
      attempts: 0,
    });
  }
  return mutations;
}
