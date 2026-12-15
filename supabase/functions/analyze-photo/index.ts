// D3-D4 photo logging (spec §8.5). Free: 3/day, quota consumed ONLY on
// success. Image arrives base64 (resized in app), analysed, never stored.
import {
  AiError,
  callAiJson,
  consumePhotoQuota,
  corsHeaders,
  FOOD_ITEM_SCHEMA_PROMPT,
  isPremium,
  json,
  photoUsedToday,
  requireUser,
} from '../_shared/ai.ts';

const FREE_PHOTO_PER_DAY = 3;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const userId = await requireUser(req);
  if (!userId) return json({ error: 'UNAUTHORIZED' }, 401);
  try {
    const body = await req.json().catch(() => ({}));
    const today = typeof body.date === 'string' ? body.date : new Date().toISOString().slice(0, 10);
    const premium = await isPremium(userId);
    const used = await photoUsedToday(userId, today);
    if (!premium && used >= FREE_PHOTO_PER_DAY) {
      return json({ error: 'QUOTA_EXCEEDED', quota: { used, limit: FREE_PHOTO_PER_DAY } }, 429);
    }
    if (typeof body.imageBase64 !== 'string' || body.imageBase64.length < 100) {
      return json({ error: 'AI_UNREADABLE' }, 422);
    }
    const result = await callAiJson({
      prompt:
        `Identify every food item on this plate (meal slot: ${body.slot ?? 'lunch'}). ` +
        `Dietary preferences: ${(body.dietPrefs ?? []).join(', ') || 'none'}.\n` +
        FOOD_ITEM_SCHEMA_PROMPT,
      imageBase64: body.imageBase64,
      imageMimeType: body.imageMimeType ?? 'image/jpeg',
    });
    const items = (result as { items?: unknown[] })?.items;
    if (!Array.isArray(items) || items.length === 0) {
      // Failed/unreadable does NOT consume quota (§8.1).
      return json({ error: 'AI_UNREADABLE' }, 422);
    }
    const newUsed = premium ? used : await consumePhotoQuota(userId, today);
    return json({
      ...(result as Record<string, unknown>),
      quota: { used: newUsed, limit: premium ? null : FREE_PHOTO_PER_DAY },
    });
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.code }, e.status);
    return json({ error: 'AI_UNREADABLE' }, 422);
  }
});
