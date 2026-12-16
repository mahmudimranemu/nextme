# Billing setup (M7) — steps for Imran

Premium billing code is complete but runs in **stub/preview mode** until the
accounts below exist. Nothing crashes; the paywall shows plan structure
without prices and says Premium is not switched on yet.

## 1. Google Play Console
1. Create the app (package name decision first — see `docs/OPEN-DECISIONS.md`).
2. Monetise → Products → Subscriptions → create:
   - `shapeward_premium_yearly` — 1 year, $59.99, 7-day free trial offer.
   - `shapeward_premium_monthly` — 1 month, $9.99, no trial.
3. Add a licence tester (your own Google account) for test purchases.

## 2. RevenueCat
1. Create a free RevenueCat account + project "Shapeward" (entitlement
   `premium`, offering `default`, products below).
2. Add the Google Play app (needs a Play service-account JSON from Play
   Console → Setup → API access).
3. Products: import both subscriptions. Entitlement: create `premium` and
   attach both products. Offering: `default` with Yearly + Monthly packages.
4. Copy the **public** Google Play SDK key into `apps/mobile/.env`:
   `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_...`
5. Webhook: RevenueCat → Integrations → Webhooks → URL
   `https://ulpbkbhhhkmjolmvycnz.supabase.co/functions/v1/revenuecat-webhook`,
   Authorization header `Bearer <secret you invent>`.

## 3. Supabase
1. Deploy the function: `supabase functions deploy revenuecat-webhook`
   (also `analyze-text`, `analyze-photo`, `scan-menu` when the AI key is set).
2. Set secrets: `supabase secrets set REVENUECAT_WEBHOOK_SECRET=<same secret>`
   and later `GROQ_API_KEY=<Gemini key>`.

## 4. Test
- Purchases need a **development or production build** (EAS), not Expo Go.
- Buy with the licence tester → webhook writes `entitlements` → app unlocks
  Premium (Vision live projection, unlimited photo/menu, alternatives).
- Restore purchase is on the paywall and Subscription screen.

Prices in the app always come from the store offering — change them in Play
Console, never in code.
