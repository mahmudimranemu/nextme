import type { Plan, ProfileRow } from '@nextme/domain';
import { requireSupabase, supabase } from './supabaseClient';

// Supabase implementation of the profile repository (spec §4.3).
// RLS policy "own profile" guarantees a user can only touch their own row.

export interface SavedProfile {
  displayName: string | null;
  profile: Record<string, unknown>;
  plan: Plan | null;
  avatar: Record<string, unknown> | null;
  notificationPrefs: Record<string, unknown>;
}

export async function fetchSavedProfile(userId: string): Promise<SavedProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, profile, plan, avatar, notification_prefs')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    displayName: (data.display_name as string | null) ?? null,
    profile: (data.profile as Record<string, unknown>) ?? {},
    plan: (data.plan as Plan | null) ?? null,
    avatar: (data.avatar as Record<string, unknown> | null) ?? null,
    notificationPrefs: (data.notification_prefs as Record<string, unknown>) ?? {},
  };
}

/** True when the user has finished onboarding (profile row with a plan). */
export async function hasCompletedProfile(userId: string): Promise<boolean> {
  const saved = await fetchSavedProfile(userId);
  return Boolean(saved?.plan);
}

export async function saveProfileRow(row: ProfileRow): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('profiles').upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}
