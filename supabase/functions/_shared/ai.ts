// Shared Edge Function helpers (M4/M5): auth, quota, AI provider call.
// Provider: Groq free tier (Imran, 15 Dec 2026), OpenAI-compatible API.
// Secrets (set with `supabase secrets set`, NEVER in the app):
//   GROQ_API_KEY      — Groq API key (required for live AI)
//   AI_API_KEY        — accepted as a fallback alias for the same key
//   AI_MODEL          — optional override for both text and vision
//   AI_MODEL_TEXT     — optional, default openai/gpt-oss-20b (fast, free)
//   AI_MODEL_VISION   — optional, default qwen/qwen3.8-27b (the only free
//                       Groq vision model; preview)
//   SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY — provided
//   by the Supabase runtime automatically.
// Without a key every AI function returns 503 AI_NOT_CONFIGURED and the
// app shows the J2 failure state; quota is never consumed on failure,
// including Groq 429 rate limits (free tier ~30 RPM / 1,000 RPD per model).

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
 * Call the AI provider (Groq chat completions, OpenAI-compatible) asking
 * for strict JSON. Text logging uses a fast text model; photo/menu use
 * the vision model. Throws AiError('AI_NOT_CONFIGURED', 503) when no key
 * is set, AiError('RATE_LIMITED', 429) on Groq rate limits, and
 * AiError('AI_UNREADABLE', 422) on provider/parse failure. Callers only
 * consume quota after a successful, parseable result.
 */
export async function callAiJson(input: {
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<unknown> {
  const apiKey = Deno.env.get('GROQ_API_KEY') ?? Deno.env.get('AI_API_KEY');
  if (!apiKey) throw new AiError('AI_NOT_CONFIGURED', 503);
  const isVision = Boolean(input.imageBase64);
  const model = isVision
    ? (Deno.env.get('AI_MODEL_VISION') ?? Deno.env.get('AI_MODEL') ?? 'qwen/qwen3.8-27b')
    : (Deno.env.get('AI_MODEL_TEXT') ?? Deno.env.get('AI_MODEL') ?? 'openai/gpt-oss-20b');
  const content: Record<string, unknown>[] = [{ type: 'text', text: input.prompt }];
  if (input.imageBase64) {
    content.push({
      type: 'image_url',
      image_url: {
        url: `data:${input.imageMimeType ?? 'image/jpeg'};base64,${input.imageBase64}`,
      },
    });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 2048,
        // Both default models can spend output tokens on reasoning, which
        // counts against max_tokens and the free tier's token caps and can
        // leave empty content. Nutrition JSON needs little reasoning:
        // gpt-oss -> low effort, reasoning kept out of the response;
        // Qwen3.8 -> reasoning off. Other (env-override) models get neither
        // parameter, since they may reject unknown fields.
        ...(model.includes('gpt-oss')
          ? { reasoning_effort: 'low', include_reasoning: false }
          : model.includes('qwen')
            ? { reasoning_effort: 'none' }
            : {}),
      }),
      signal: controller.signal,
    });
    if (res.status === 429) throw new AiError('RATE_LIMITED', 429);
    if (!res.ok) throw new AiError('AI_UNREADABLE', 422);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      throw new AiError('AI_UNREADABLE', 422);
    }
    // JSON mode should return bare JSON; tolerate a fenced block anyway.
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    return JSON.parse(cleaned);
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError('AI_UNREADABLE', 422);
  } finally {
    clearTimeout(timeout);
  }
}

export const FOOD_ITEM_SCHEMA_PROMPT = `Return ONLY JSON: {"items":[{"name":string,"portion":"S"|"M"|"L","grams":number,"kcalLow":number,"kcalHigh":number,"kcal":number,"proteinG":number,"carbsG":number,"fatG":number,"fibreG":number,"confidence":"high"|"medium"|"low"}],"editableAssumptions":[{"item":number,"label":string,"options":[string]}]}
Rules: estimate typical home/restaurant portions; ALWAYS give kcal as a range (kcalLow-kcalHigh) with kcal inside it; include hidden calories (oil, sauces, dressings) in the range; never comment on body, weight, or "good/bad" food; if you cannot identify food, return {"items":[]}.`;
