import {
  GUEST_USER_ID,
  draftToProfileRow,
  guestMigrationMutations,
  type OnboardingDraft,
  type Plan,
} from '@shapeward/domain';
import { hasCompletedProfile, saveProfileRow, type SavedProfile } from '../../data/profileRepository';
import { useTodayStore } from '../today/store';
import { useOnboardingStore } from './store';

// Guest mode helpers: build the local-only profile a guest runs on, and
// migrate everything to a real account when they sign up/sign in.

/** SavedProfile shape built purely from onboarding answers — no Supabase. */
export function draftToLocalProfile(
  draft: OnboardingDraft,
  plan: Plan,
  timeZone: string,
): SavedProfile {
  const row = draftToProfileRow(draft, plan, {
    userId: GUEST_USER_ID,
    timeZone,
    nowIso: new Date().toISOString(),
  });
  return {
    displayName: row.display_name,
    timeZone: row.time_zone,
    units: row.units,
    profile: { ...row.profile, currentWeightKg: draft.weightKg },
    plan: row.plan,
    avatar: row.avatar as unknown as Record<string, unknown>,
    streak: { current: 0, best: 0, lastLoggedDate: null },
    consents: row.consents as unknown as Record<string, unknown>,
    notificationPrefs: row.notification_prefs as unknown as Record<string, unknown>,
  };
}

/** Put the today store into guest mode with the local profile. */
export function activateGuestToday(profile: SavedProfile): void {
  const today = useTodayStore.getState();
  if (today.userId !== GUEST_USER_ID) today.setUser(GUEST_USER_ID);
  today.setProfile(profile, false);
}

/**
 * Migrate a completed guest to a real account: save their profile/plan to
 * Supabase (unless the account already has a plan — then keep the account
 * plan and only bring the logs over), replay local logs/weigh-ins/
 * favourites through the offline queue, and clear guest state.
 * Returns true when a guest migration actually ran.
 */
export async function migrateGuestToAccount(
  userId: string,
  timeZone: string,
): Promise<boolean> {
  const onboarding = useOnboardingStore.getState();
  const { guestMode, guestDraft, completedPlan } = onboarding;
  if (!guestMode || !guestDraft || !completedPlan) return false;

  let accountHasPlan = false;
  try {
    accountHasPlan = await hasCompletedProfile(userId);
  } catch {
    accountHasPlan = false; // offline check: save guest plan, upsert is safe
  }
  if (!accountHasPlan) {
    const row = draftToProfileRow(guestDraft, completedPlan, {
      userId,
      timeZone,
      nowIso: new Date().toISOString(),
    });
    // Preserve weigh-in-updated current weight if the guest logged any.
    const todayState = useTodayStore.getState();
    const latestWeighIn = Object.entries(todayState.weighIns).sort(([a], [b]) =>
      a.localeCompare(b),
    ).at(-1);
    if (latestWeighIn) {
      row.profile = { ...row.profile, currentWeightKg: latestWeighIn[1] };
    }
    await saveProfileRow(row);
  }

  const todayState = useTodayStore.getState();
  const mutations = guestMigrationMutations({
    days: todayState.days,
    weighIns: todayState.weighIns,
    favourites: todayState.favourites,
  });
  todayState.adoptGuestData(userId, mutations);
  onboarding.markCompleted(userId, completedPlan);
  return true;
}
