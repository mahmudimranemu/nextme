// D2 text logging (spec §8.4). Unlimited for everyone (rate limit TODO:
// per-user hourly counter). No AI key -> 503 AI_NOT_CONFIGURED.
import {
  AiError,
  callAiJson,
  corsHeaders,
  FOOD_ITEM_SCHEMA_PROMPT,
  json,
  requireUser,
} from '../_shared/ai.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const userId = await requireUser(req);
  if (!userId) return json({ error: 'UNAUTHORIZED' }, 401);
  try {
    const body = await req.json().catch(() => ({}));
    const text = typeof body.text === 'string' ? body.text.slice(0, 500) : '';
    if (!text.trim()) return json({ error: 'AI_UNREADABLE' }, 422);
    const result = await callAiJson({
      prompt: `A user ate: "${text}" (meal slot: ${body.slot ?? 'lunch'}). ` +
        `Dietary preferences: ${(body.dietPrefs ?? []).join(', ') || 'none'}. ` +
        `Flag likely allergens from: ${(body.allergens ?? []).join(', ') || 'none'} in item names if relevant.\n` +
        FOOD_ITEM_SCHEMA_PROMPT,
    });
    const items = (result as { items?: unknown[] })?.items;
    if (!Array.isArray(items) || items.length === 0) {
      return json({ error: 'AI_UNREADABLE' }, 422);
    }
    return json(result);
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.code }, e.status);
    return json({ error: 'AI_UNREADABLE' }, 422);
  }
});
