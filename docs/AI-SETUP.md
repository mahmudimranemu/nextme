# Shapeward AI setup — Groq free tier

This switches on text food logging, photo food logging and menu scan using
Groq's free tier (chosen 15 Dec 2026 — no card needed). Until this is done,
those screens show the friendly "not switched on yet" state and no free
quota is used. AI logging needs a signed-in account (guests get a friendly
"create a free account" prompt — quota is per user, server-side).

## What only Imran can do

1. Open the Groq console: https://console.groq.com — sign up / sign in
   (free plan, no card).
2. Go to **API Keys** (https://console.groq.com/keys) → **Create API Key**,
   name it e.g. `shapeward`. Copy the key (starts with `gsk_`).
   Never paste it into chat, the app, GitHub or `.env`.
3. In the Supabase project (rename it to **Shapeward** in the dashboard —
   currently still under the old name), add it as an Edge Function secret
   named exactly `GROQ_API_KEY`. (Muse can open the right dashboard page
   with you; you paste the value yourself.) The code also accepts the old
   name `AI_API_KEY` as a fallback alias, but `GROQ_API_KEY` is the one
   to use.
4. Tell Muse "key added" — that's it from your side.

Optional model overrides (not required; defaults below are already in code):
`AI_MODEL_TEXT`, `AI_MODEL_VISION`, or `AI_MODEL` for both.

## Models used (free tier, Dec 2026)

- **Text logging:** `openai/gpt-oss-20b` — fast and more than capable of
  turning "2 eggs and toast" into structured nutrition JSON.
- **Photo + menu scan:** `qwen/qwen3.8-27b` — currently the only free Groq
  model that can see images (it's a preview model, so it may change; each
  image costs roughly 2,048 tokens).

## Then Muse does

Deploy the three AI Edge Functions (all require a signed-in user):

```bash
supabase functions deploy analyze-text
supabase functions deploy analyze-photo
supabase functions deploy scan-menu
```

Then test in this order: one typed meal, one food photo, one menu photo.
Confirm a failed result does not consume the free quota, and that results
show a calorie range, never one exact-looking number.

## Free-tier limits (plain language)

- Roughly **30 requests/minute and 1,000 requests/day per model**, shared
  across **all** Shapeward users (it's one key), plus token caps
  (~8K tokens/minute, ~200K tokens/day per model).
- That's plenty for testing and a small beta. If the limit is hit, the app
  says "AI is busy right now — try again in a minute" and nobody's free
  photo/menu quota is used up.
- Limits and free models can change — Llama 4 Scout, for example, left the
  free tier in July 2026. Check https://console.groq.com/docs/rate-limits
  for the current numbers.

## Privacy caution

- Food photos and meal text are sent to Groq for analysis, then discarded
  by Shapeward (never stored). Do **not** assume Groq's free tier has the
  same data terms as a paid plan — read Groq's current data policy /
  terms before real users send health-related photos or text, and move to
  a paid tier (Groq or another provider) before public launch if the terms
  don't fit. Test with your own photos for now.
- The key lives only in Supabase secrets, never in the mobile app.

## Switching provider/model later

The provider call is isolated in `supabase/functions/_shared/ai.ts`
(`callAiJson`). To change models, set `AI_MODEL_TEXT` / `AI_MODEL_VISION`
secrets — no code change. To change provider entirely, rewrite that one
function; the app contracts, quota logic and screens stay the same.
