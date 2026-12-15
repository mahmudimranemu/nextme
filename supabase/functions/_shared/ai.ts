// Shared Edge Function helpers (M4/M5): auth, quota, AI provider call.
// Secrets (set with `supabase secrets set`, NEVER in the app):
//   AI_API_KEY        — Gemini API key (required for live AI)
//   AI_MODEL          — optional, defaults to a Gemini Flash-class model
//   SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY — provided
//   by the Supabase runtime automatically.
// Without AI_API_KEY every AI function returns 503 AI_NOT_CONFIGURED and
// the app shows the J2 failure state; quota is never consumed on failure.

import { createClient } from 'jsr:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function serviceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );
}

/** Verify the caller's JWT; returns user id or null. */
export async function requireUser(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization');
  if (!auth) return null;
  const client = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: auth } } },
  );
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

export async function isPremium(userId: string): Promise<boolean> {
  const { data } = await serviceClient()
    .from('entitlements')
    .select('premium, expires_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (!data?.premium) return false;
  return !data.expires_at || new Date(data.expires_at).getTime() > Date.now();
}

interface QuotaRow {
  photo: { date: string | null; used: number };
  menu: { isoWeek: string | null; used: number };
  text?: { hour: string | null; used: number };
}

async function getQuota(userId: string): Promise<QuotaRow> {
  const { data } = await serviceClient()
    .from('quota')
    .select('photo, menu')
    .eq('user_id', userId)
    .maybeSingle();
  return {
    photo: data?.photo ?? { date: null, used: 0 },
    menu: data?.menu ?? { isoWeek: null, used: 0 },
  };
}

async function saveQuota(userId: string, quota: QuotaRow): Promise<void> {
  await serviceClient()
    .from('quota')
    .upsert({ user_id: userId, photo: quota.photo, menu: quota.menu }, { onConflict: 'user_id' });
}

/** Check photo quota WITHOUT consuming. Returns used count for today. */
export async function photoUsedToday(userId: string, today: string): Promise<number> {
  const quota = await getQuota(userId);
  return quota.photo.date === today ? quota.photo.used : 0;
}

export async function consumePhotoQuota(userId: string, today: string): Promise<number> {
  const quota = await getQuota(userId);
  const used = (quota.photo.date === today ? quota.photo.used : 0) + 1;
  quota.photo = { date: today, used };
  await saveQuota(userId, quota);
  return used;
}

export async function menuUsedThisWeek(userId: string, isoWeek: string): Promise<number> {
  const quota = await getQuota(userId);
  return quota.menu.isoWeek === isoWeek ? quota.menu.used : 0;
}

export async function consumeMenuQuota(userId: string, isoWeek: string): Promise<number> {
  const quota = await getQuota(userId);
  const used = (quota.menu.isoWeek === isoWeek ? quota.menu.used : 0) + 1;
  quota.menu = { isoWeek, used };
  await saveQuota(userId, quota);
  return used;
}

export function isoWeekKey(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = (dt.getUTCDay() + 6) % 7;
  const thursday = new Date(dt);
  thursday.setUTCDate(dt.getUTCDate() - day + 3);
  const year = thursday.getUTCFullYear();
  const week = Math.ceil(((thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export class AiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

/**
 * Call the AI provider (Gemini generateContent) asking for strict JSON.
 * Throws AiError('AI_NOT_CONFIGURED', 503) when no key is set, and
 * AiError('AI_UNREADABLE', 422) on provider/parse failure.
 */
export async function callAiJson(input: {
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<unknown> {
  const apiKey = Deno.env.get('AI_API_KEY');
  if (!apiKey) throw new AiError('AI_NOT_CONFIGURED', 503);
  const model = Deno.env.get('AI_MODEL') ?? 'gemini-2.5-flash';
  const parts: Record<string, unknown>[] = [{ text: input.prompt }];
  if (input.imageBase64) {
    parts.push({
      inline_data: {
        mime_type: input.imageMimeType ?? 'image/jpeg',
        data: input.imageBase64,
      },
    });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { response_mime_type: 'application/json', temperature: 0.2 },
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) throw new AiError('AI_UNREADABLE', 422);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string') throw new AiError('AI_UNREADABLE', 422);
    return JSON.parse(text);
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError('AI_UNREADABLE', 422);
  } finally {
    clearTimeout(timeout);
  }
}

export const FOOD_ITEM_SCHEMA_PROMPT = `Return ONLY JSON: {"items":[{"name":string,"portion":"S"|"M"|"L","grams":number,"kcalLow":number,"kcalHigh":number,"kcal":number,"proteinG":number,"carbsG":number,"fatG":number,"fibreG":number,"confidence":"high"|"medium"|"low"}],"editableAssumptions":[{"item":number,"label":string,"options":[string]}]}
Rules: estimate typical home/restaurant portions; ALWAYS give kcal as a range (kcalLow-kcalHigh) with kcal inside it; include hidden calories (oil, sauces, dressings) in the range; never comment on body, weight, or "good/bad" food; if you cannot identify food, return {"items":[]}.`;
