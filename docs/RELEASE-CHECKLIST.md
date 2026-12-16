# Shapeward release checklist (M10)

## Decisions that must happen BEFORE first Play upload
- [x] **Android package name** — `com.shapeward.app`
      (dev: `com.shapeward.app.dev`). It can NEVER change after first upload.
- [ ] **Name/trademark** — "Shapeward" is the final name (Imran,
      16 Dec 2026). Trademark + domain/social checks before public launch.
- [ ] **Logo** — placeholder icon/splash/notification assets in
      `apps/mobile/assets/brand/`; swap in final logo files when they arrive.
- [ ] **Play developer account type** — personal accounts need 12 testers
      for 14 days of closed testing before production; organisation
      accounts are exempt.

## Accounts & secrets (see docs/BILLING-SETUP.md, docs/OPEN-DECISIONS.md)
- [ ] Supabase production project on Pro ($25/mo) before launch; free
      project pauses after ~1 week inactive and has no backups.
- [ ] Deploy Edge Functions: analyze-text, analyze-photo, scan-menu,
      revenuecat-webhook, export-data, delete-account.
- [ ] Secrets: `GROQ_API_KEY`, `REVENUECAT_WEBHOOK_SECRET` (never in app).
- [ ] RevenueCat + Play products `shapeward_premium_yearly/monthly`;
      `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in `.env`.
- [ ] Turn Supabase confirm-email back ON if disabled for testing.
- [ ] Recipe catalogue dietitian review (seed values are rounded estimates).

## Legal / Play policy
- [ ] Privacy policy counsel-reviewed and published at a live URL
      (draft: `docs/legal/privacy-policy-DRAFT.md`).
- [ ] Terms published; account-deletion web page live.
- [ ] Play Health declaration + Data safety form
      (`docs/legal/play-health-and-data-safety-checklist.md`).
- [ ] Content rating, target audience 18+, no-ads declaration.

## Build & test
- [ ] EAS development build tested on a real Android phone (camera,
      notifications, billing, share sheet — Expo Go cannot verify these).
- [ ] `eas build --profile preview` (APK) smoke test.
- [ ] `eas build --profile production` (AAB) → internal track.
- [ ] Closed testing (12 testers / 14 days if personal account).
- [ ] Sam test vector end-to-end on device: 1,900 kcal, 11 glasses,
      P119/C214/F63, goal 2027-06-21.

## Store listing draft copy
- **Title:** Shapeward: Diet & Future Body
- **Short description:** See who you're becoming — and what to eat next.
- **Full description (draft):** Other apps count your calories. Shapeward
  shows you who you're becoming — and tells you what to eat next. Set a
  safe goal, see your future body update with your habits, log food by
  text or photo in seconds, scan restaurant menus for your best picks,
  and keep a kind streak going. No shaming, no red screens — just your
  next meal, day by day. General wellness guidance, not medical
  advice. 18+.
- **Screenshots needed:** Today (next meal + ring), Vision future body,
  Photo log result, Menu scan picks, Recipes, Progress/share card.
  (Capture on device after final logo/design pass.)

## Performance sanity (M10)
- Android JS bundle (Hermes): ~6.2 MB (grew with camera/billing/share native modules). Assets: 3 avatar PNGs (~1 MB).
- No heavy native deps beyond camera/purchases/view-shot.
- Re-check bundle size after adding 3D GLB assets (budget them small).
