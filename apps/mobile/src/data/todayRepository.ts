import type { FoodLogEntry, StreakState } from '@shapeward/domain';
import { requireSupabase, supabase } from './supabaseClient';

// M3 repositories: days / food_logs / weigh_ins / entitlements / favourites.
// RLS guarantees owner-only access. All writes are upserts keyed by
// client-generated ids/dates so offline queue replays are idempotent.

export interface RemoteDay {
  date: string;
  waterMl: number;
  kcalEaten: number;
}

export interface RemoteTodayData {
  day: RemoteDay | null;
  logs: FoodLogEntry[];
  weighInKg: number | null;
  /** Dates (yyyy-MM-dd) with any food/water log, for streak computation. */
  loggedDates: string[];
  premium: boolean;
}

function rowToEntry(row: Record<string, unknown>): FoodLogEntry {
  return {
    id: row.id as string,
    date: row.date as string,
    slot: row.slot as FoodLogEntry['slot'],
    source: row.source as FoodLogEntry['source'],
    items: row.items as FoodLogEntry['items'],
    totalKcal: row.total_kcal as number,
    recipeId: (row.recipe_id as string | null) ?? undefined,
    createdAt: row.created_at as string,
  };
}

export async function fetchTodayData(userId: string, date: string): Promise<RemoteTodayData> {
  const client = requireSupabase();
  const since = new Date(`${date}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 120);
  const sinceStr = since.toISOString().slice(0, 10);
  const [dayRes, logsRes, weighRes, daysRes, entRes] = await Promise.all([
    client.from('days').select('date, water_ml, kcal_eaten').eq('user_id', userId).eq('date', date).maybeSingle(),
    client.from('food_logs').select('*').eq('user_id', userId).eq('date', date).order('created_at'),
    client.from('weigh_ins').select('weight_kg').eq('user_id', userId).eq('date', date).maybeSingle(),
    client
      .from('days')
      .select('date, kcal_eaten, water_ml')
      .eq('user_id', userId)
      .gte('date', sinceStr)
      .lte('date', date),
    client.from('entitlements').select('premium, expires_at').eq('user_id', userId).maybeSingle(),
  ]);
  for (const res of [dayRes, logsRes, weighRes, daysRes]) {
    if (res.error) throw new Error(res.error.message);
  }
  const loggedDates = (daysRes.data ?? [])
    .filter((d) => (d.kcal_eaten as number) > 0 || (d.water_ml as number) > 0)
    .map((d) => d.date as string);
  const ent = entRes.data as { premium: boolean; expires_at: string | null } | null;
  const premium = Boolean(
    ent?.premium && (!ent.expires_at || new Date(ent.expires_at).getTime() > Date.now()),
  );
  return {
    day: dayRes.data
      ? {
          date: dayRes.data.date as string,
          waterMl: dayRes.data.water_ml as number,
          kcalEaten: dayRes.data.kcal_eaten as number,
        }
      : null,
    logs: (logsRes.data ?? []).map((r) => rowToEntry(r as Record<string, unknown>)),
    weighInKg: weighRes.data ? Number(weighRes.data.weight_kg) : null,
    loggedDates,
    premium,
  };
}

export async function upsertDay(
  userId: string,
  date: string,
  totals: {
    kcalEaten: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fibreG: number;
    waterMl: number;
    complete: boolean;
    overBy: number;
  },
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('days').upsert(
    {
      user_id: userId,
      date,
      kcal_eaten: totals.kcalEaten,
      protein_g: totals.proteinG,
      carbs_g: totals.carbsG,
      fat_g: totals.fatG,
      fibre_g: totals.fibreG,
      water_ml: totals.waterMl,
      complete: totals.complete,
      over_by: totals.overBy,
    },
    { onConflict: 'user_id,date' },
  );
  if (error) throw new Error(error.message);
}

export async function upsertFoodLog(userId: string, entry: FoodLogEntry): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('food_logs').upsert(
    {
      id: entry.id,
      user_id: userId,
      date: entry.date,
      slot: entry.slot,
      source: entry.source,
      items: entry.items,
      total_kcal: entry.totalKcal,
      recipe_id: entry.recipeId ?? null,
      created_at: entry.createdAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteFoodLog(userId: string, id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('food_logs').delete().eq('user_id', userId).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function upsertWeighIn(
  userId: string,
  date: string,
  weightKg: number,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('weigh_ins')
    .upsert({ user_id: userId, date, weight_kg: weightKg }, { onConflict: 'user_id,date' });
  if (error) throw new Error(error.message);
}

export async function fetchWeighIns(
  userId: string,
): Promise<{ date: string; weightKg: number }[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('weigh_ins')
    .select('date, weight_kg')
    .eq('user_id', userId)
    .order('date');
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    date: r.date as string,
    weightKg: Number(r.weight_kg),
  }));
}

export async function updateProfileFields(
  userId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('profiles')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function upsertFavourite(
  userId: string,
  itemType: string,
  itemId: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('favourites').upsert(
    { user_id: userId, item_type: itemType, item_id: itemId, payload },
    { onConflict: 'user_id,item_type,item_id' },
  );
  if (error) throw new Error(error.message);
}

export type { StreakState };
