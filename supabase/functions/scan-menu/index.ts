// E1-E3 menu scan (spec §8.6). Free: 1/week (ISO week, resets Monday),
// quota consumed only on success. Ranking/allergen rules run in the app
// (packages/domain menu.ts) AND allergen-likely dishes are flagged here;
// nothing is ever labelled "safe".
import {
  AiError,
  callAiJson,
  consumeMenuQuota,
  corsHeaders,
  isPremium,
  isoWeekKey,
  json,
  menuUsedThisWeek,
  requireUser,
} from '../_shared/ai.ts';

const FREE_MENU_PER_WEEK = 1;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const userId = await requireUser(req);
  if (!userId) return json({ error: 'UNAUTHORIZED' }, 401);
  try {
    const body = await req.json().catch(() => ({}));
    const today = typeof body.date === 'string' ? body.date : new Date().toISOString().slice(0, 10);
    const week = isoWeekKey(today);
    const premium = await isPremium(userId);
    const used = await menuUsedThisWeek(userId, week);
    if (!premium && used >= FREE_MENU_PER_WEEK) {
      return json({ error: 'QUOTA_EXCEEDED', quota: { used, limit: FREE_MENU_PER_WEEK } }, 429);
    }
    if (typeof body.imageBase64 !== 'string' || body.imageBase64.length < 100) {
      return json({ error: 'AI_UNREADABLE' }, 422);
    }
    const result = await callAiJson({
      prompt:
        `Read this restaurant menu. For each dish estimate nutrition for a typical serving. ` +
        `User has ${body.remainingKcal ?? 700} kcal left today, diet style ${body.dietStyle ?? 'balanced'}, ` +
        `preferences ${(body.dietPrefs ?? []).join(', ') || 'none'}, allergens ${(body.allergens ?? []).join(', ') || 'none'}, ` +
        `dislikes ${(body.dislikes ?? []).join(', ') || 'none'}. ` +
        `Return ONLY JSON: {"dishes":[{"name":string,"description":string,"kcalLow":number,"kcalHigh":number,"proteinG":number,"carbsG":number,"fatG":number,"likelyAllergens":[string],"dietFlags":[string],"tips":[string]}]}. ` +
        `likelyAllergens must list any of the user's allergens the dish likely contains (err on including). ` +
        `dietFlags: which of halal/vegetarian/vegan/gluten_free the dish appears to satisfy. ` +
        `tips: 1 short practical tip (sauce on side, swap fries for salad). ` +
        `NEVER call a dish safe for an allergy. If no menu is readable return {"dishes":[]}.`,
      imageBase64: body.imageBase64,
      imageMimeType: body.imageMimeType ?? 'image/jpeg',
    });
    const dishes = (result as { dishes?: unknown[] })?.dishes;
    if (!Array.isArray(dishes) || dishes.length === 0) {
      return json({ error: 'AI_UNREADABLE' }, 422);
    }
    const newUsed = premium ? used : await consumeMenuQuota(userId, week);
    return json({
      dishes,
      quota: { used: newUsed, limit: premium ? null : FREE_MENU_PER_WEEK },
    });
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.code }, e.status);
    return json({ error: 'AI_UNREADABLE' }, 422);
  }
});
