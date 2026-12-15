import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Backend: Supabase Free (Imran, 15 Dec 2026). URL + anon key come from .env.
// The anon key is safe in the app ONLY because Row-Level Security protects
// every table. The service-role key must never ship in the app.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy apps/mobile/.env.example to .env and add your project URL + anon key (see README).',
    );
  }
  return supabase;
}
