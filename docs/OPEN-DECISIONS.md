# Open decisions & blockers — needs Imran

Running register. Code degrades gracefully around every item below;
nothing here blocks local testing.

| # | Item | Needed from Imran | Blocks | Status |
|---|---|---|---|---|
| 1 | AI provider key — Groq free tier chosen 2026-12-15 (text openai/gpt-oss-20b, vision qwen/qwen3.8-27b) | Create free key at console.groq.com, add as Supabase Edge Function secret `GROQ_API_KEY` (never in app/chat) — docs/AI-SETUP.md | M4/M5 live AI | Not yet — functions return J2 "not configured" state |
| 2 | RevenueCat account + Play Console app + subscription products | Create accounts, products `shapeward_premium_monthly/yearly`, put RevenueCat public SDK key in `.env` | M7 live billing | Not yet — stub/preview mode |
| 3 | Google Play developer account (personal vs organisation) | Decide + register; affects closed-testing requirement | Release | Open |
| 4 | Android package name | `com.shapeward.app` set (final name 16 Dec 2026; cannot change after first Play upload) | Release | Done in app.config.ts |
| 5 | Shapeward name trademark/store check | Final name chosen by Imran 16 Dec 2026 (formerly NextMe); still run trademark + domain/social checks before public launch | Public launch | Name final; checks pending |
| 6 | 3D avatar GLB assets (morph targets) | Commission/produce GLBs per spec §9 | M6 real 3D | 2D renderer interface built |
| 7 | Recipe catalogue dietitian review | Registered dietitian reviews seed recipes/nutrition | M8 launch quality | Seed = rounded estimates, marked pending |
| 8 | Suggested-meal seed nutrition (M3) | Same dietitian review | M3 accuracy | Rounded estimates from Stitch designs |
| 9 | Development build (EAS) vs Expo Go | EAS account + first dev build; needed for notifications/camera/billing native behaviour | Device testing fidelity | Expo Go works with caveats |
| 10 | Supabase production project + Pro plan | Create `shapeward-prod`, upgrade before launch (free pauses ~1 week idle, no backups) | Launch | Dev project only |
| 11 | Privacy policy / terms counsel review | Lawyer review of docs/legal drafts | Launch | Drafts in repo |
| 12 | Support resources per country (ED safeguards) | Confirm helplines list | Launch | Placeholder copy |
| 13 | Logo final files | Wordmark brief set (Jakarta 700 Ink, lime arrow in "w"); placeholder assets in `apps/mobile/assets/brand/` | Store listing | Placeholders in; swap when final files arrive |
| 14 | Confirm-email setting | Turn back ON before launch if disabled for testing | Launch | Testing convenience |
