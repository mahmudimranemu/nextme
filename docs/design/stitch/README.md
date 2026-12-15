# Stitch design reference — onboarding A1–B18

Source: Imran's full Stitch export `stitch_nextme_fitness_app_ui` (Dec 2026),
kept outside the repo (24 MB). Onboarding screens were restyled pixel-close to
the exports on 15 Dec 2026. Shared tokens: Evergreen `#1F6F5C`, Coral
`#FF7A59`, Lime `#C6F24E`, Ink `#14201C`, Slate `#5B6B66`, Mist `#F6F8F4`,
border `#E2E8E4`, card radius 20, button radius 14, page margin 20,
Plus Jakarta Sans headings, Inter body. Shared RN primitives live in
`apps/mobile/src/features/onboarding/stitch.tsx`.

| Screen | Export folder | Implementation notes |
|---|---|---|
| A1 Splash | `a1_splash` | Wordmark + lime arrow, tagline; auto-advances to A2 after 1.6 s, tap skips |
| A2 Welcome | `a2_welcome` | Now/Goal drag slider; see `A2-welcome.md`. Goal image is a fallback treatment (remote URL returned 403) |
| B1 Goal | `b1_what_s_your_goal` | Option cards with icon tiles; sample pre-selection not applied (user must choose) |
| B2 About you | `b2_a_little_about_you` | Age stepper (18+ gate wins over design's 16 min), sex chips, name input |
| B3 Height & weight | `b3_height_weight` | Sliders + kg/cm ↔ lb/ft toggle in title row; defaults 175 cm / 84 kg shown for confirmation |
| B4 Activity | `b4_activity_level` | Option cards as B1 |
| B5 How do you eat | `b5_how_do_you_eat` | Preference/allergy chips (+ Add other), dislike search + removable tags; sample Halal/Peanuts not pre-selected |
| B6 Health notes | `b6_health_notes` | Checkbox list + None of these, info card, Skip link; health-data consent toggle kept (required by spec) |
| B7 Body status | `b7_your_body_status` | BMI gauge (exact arc geometry, needle from BMI), info rows, suggested target highlight |
| B8 Set your target | `b8_set_your_target` | Now/Healthy chips, target stepper, healthy-range band, timeframe segments, summary stats |
| B9 Unsafe guardrail | `b9_unsafe_goal_guardrail` | Same screen as B8 in warning state; amber guardrail card with Use healthy pace |
| B10 Eating style | `b10_choose_eating_style` | Option cards, Balanced Recommended lime badge |
| B11 Plan around your day | `b11_plan_around_your_day` | Wake/sleep cards (±30 min steppers added for editing), meal rows with time steppers + checkboxes |
| B12 Promises | `b12_our_promises` | 4 promise cards; personalisation/analytics consent toggles kept below |
| B13 Create your future you | `b13_create_your_future_you` | Avatar preview image, skin tones (exact hexes), body shape A–E, clothing + conditional hijab, hair styles; Female/Male base chips added (logic needs it) |
| B14 Future body | `b14_see_your_future_body` | Now/Goal slider (bottom pills), locked Month 1/3 timeline, goal-date line |
| B15 Paywall | `b15_paywall` | Preview + locked months, 5 benefits, Yearly/Monthly cards; prices from stub config (real prices from Play/RevenueCat in M7), Continue free is the working CTA |
| B16 Plan ready | `b16_your_plan_is_ready` | 2×2 stat tiles (real plan values; hydration = computed glasses, not sample 8), trajectory card, next steps, macro bars kept |
| B17 Save your plan | `b17_save_your_plan` | Recap card, Apple/Google/email buttons (Apple/Google show coming-soon until wired), email form preserved |
| B18 Gentle reminders | `b18_gentle_reminders` | Lock-screen notification panel (lunch time from schedule), reminder toggles kept, Turn on reminders / Maybe later both save the plan |

Assets (`apps/mobile/assets/`, optimised PNGs, reused across screens):
`welcome-now.png` (extracted embedded avatar, B13/B14/B16/B17 + A2),
`welcome-goal.png` (fallback leaner treatment — replace when the real Goal
render is available), `paywall-avatar.png` (B15 embedded image).

## M3 — Today, water, weigh-in, reminders (15 Dec 2026)

| Screen | Export folder | Implementation notes |
|---|---|---|
| C1 Today Day 1 | `c1_today_day_1_morning` | Lime welcome card, streak pill 0 (coral-soft), next-meal card, empty ring/macros, water row, timeline. Water total = computed glasses (11 for Sam), not sample 8 |
| C2 Today main | `c2_today_main` | Evergreen next-meal card (Done/Change/Log photo), ring + 2×2 macro-left bars, water row + pacing copy, timeline, vision teaser when closer to goal, coral FAB |
| C3 End of day | `c3_today_end_of_day` | Lime day-complete card, green ring, Goal-reached water, all-ticked timeline, tomorrow's breakfast card, Share today (system share) |
| C4 Over target | `c4_today_over_target` | Amber ring + "kcal over", kind supportive card + walk row, never red; streak unaffected |
| C5 Change meal Premium | `c5_change_meal_premium` | Bottom sheet, constraint chips, Best/Good fit option cards; food photos replaced by icon tiles until recipe images exist (M8) |
| C6 Change meal Free | `c6_change_meal_free` | 1 unlocked option + 2 locked (dimmed, lock overlay), Premium pill, Try Premium CTA (billing M7), Not now |
| D6 Meal entry detail | `d6_meal_entry_detail` | Hero (icon tile until food photos), kcal + range, macro cells, portion S/M/L segmented, meal/time editors, favourite, save/delete + Undo toast |
| D7 Water detail | `d7_water_detail` | Illustrated glass with live fill, big numbers, pacing pill + checkpoint dots, +1 glass / + Bottle, reminders row, Undo snackbar |
| D8 Morning weigh-in | `d8_morning_weigh_in` | Bottom sheet, − value + stepper, ruler ticks, last weigh-in, avatar note card, Save / Weigh in later; kg/lb per profile |
| I2 Reminders | `i2_reminders_settings` | Meals (per-slot toggle + time steppers), smart water, weigh-in days/time, streak time, quiet hours edit; checkboxes rendered as switches |
| J3 Today offline | `j3_today_offline` | Slim offline banner over the live Today screen (ring/water/timeline keep working from cache); Log photo disabled "needs internet" |

Tab bar restyled to the Stitch 5-tab design (icons + raised evergreen
Vision circle).

## M4 — AI logging (D1–D5, J2)

| ID | Screen | Implementation |
| --- | --- | --- |
| D1 | Quick log sheet | `features/logging/components.tsx` LogSheet: slot chips, text + mic, photo/menu tiles with free counts, recents + favourites one-tap, +1 glass water |
| D2 | Text log result | AiResultSheet: quoted input, items with ranges + S/M/L, total bar "we'll log", macros, Save/Edit text |
| D3 | Photo camera | CameraCapture: context pill (slot · kcal left), frame guide, upload, shutter, free count; expo-camera (works in Expo Go Android) |
| D4 | Photo AI result | AiResultSheet with photo header, "We found N items", ranges, portions, Retake |
| D5 | Photo limit | LimitSheet: Premium trial / log by text / Not now |
| J2 | AI couldn't recognise | AiFailureSheet: retake or type it; "didn't use a free photo log" |

AI runs in Supabase Edge Functions (`analyze-text`, `analyze-photo`) with the
key in Edge Function secrets (`GROQ_API_KEY`). No key yet → 503
`AI_NOT_CONFIGURED` → J2 state; quota (3 photos/day free) is server-side and
only consumed on success. Images are resized to 1024px in-app, sent base64,
never stored. Deviations: mic is visual only (speech-to-text later); item
labels overlaid on the D4 photo are not drawn (items listed below instead).

## M5 — Menu scan (E1–E3)

| ID | Screen | Implementation |
| --- | --- | --- |
| E1 | Menu scan camera | CameraCapture menu mode: context pill (slot · kcal left · diet · allergen), lime scan line, upload, "1 free scan this week" |
| E2 | Best picks | `features/logging/MenuResults.tsx`: context chips, top 3 ranked with Best/Good fit, tips, Log this; Enjoy in moderation (collapsed amber); Not a great fit today (muted, friendly swap); estimates + allergen disclaimer |
| E3 | Weekly limit | LimitSheet menu kind: resets Monday, Premium unlimited, text-log fallback |

Ranking/allergen rules in `packages/domain/src/menu.ts` (tested): allergen-
likely dishes are never top picks, carry a warning, and nothing is ever
labelled "safe". Edge Function `scan-menu` enforces 1 free scan/week
server-side, consumed only on success; no `GROQ_API_KEY` → J2 state.

## M6 — Vision (F1–F5)

| ID | Screen | Implementation |
| --- | --- | --- |
| F1 | Vision free | Now/Goal compare, Month 1/3 stops locked, lost/goal-date stats, Premium live-projection card, Weigh in |
| F2 | Vision premium | Scrubbable Now/Month 1/Month 3/Goal stops, pace headline, Why it changed (true statements only), Two futures, Monday check-in |
| F3 | Two futures | Plan vs last-7-days avatars/dates, week difference, weekend tweak, Got it |
| F4/F5 | Weekly pace update | Monday check-in modal: positive (moved closer) / gentle (shifted a little + walk nudge), streak, Share (weight hidden) |

Avatar renders through `AvatarRenderer` (`features/vision/VisionScreen.tsx`) —
the drop-in point for the future 3D GLB morph renderer. Today: 2D silhouette
from B13 choices, width from domain BMI→morph; scrub interpolates weight
between stops. Every screen carries "A motivational projection based on your
data. Real results vary." Deviation: stops are tap-to-scrub buttons rather
than a drag slider (accessible, same data).

## M7 — Billing (B15, I3)

| ID | Screen | Implementation |
| --- | --- | --- |
| B15 | Paywall | `features/billing/Paywall.tsx`: future-body header, 5 benefits, Yearly (Save 50%, trial) / Monthly plan cards, trial CTA, cancel-anytime + reminder copy, Continue free, Restore · Terms · Privacy |
| I3 | Subscription | Premium card (plan, renewal/trial-end), What you have list, Change plan, Manage in Google Play, Restore; free-plan state with See Premium |

RevenueCat (`react-native-purchases`, lazy-required so Expo Go never
crashes) + webhook Edge Function → `entitlements`. Stub mode until accounts
exist: no prices shown (prices only ever from store offerings), purchase
explains Premium is not switched on. Setup steps: `docs/BILLING-SETUP.md`.
Deviation: "Manage in App Store" → "Manage in Google Play" (Android v1).

## M8 — Recipes + Progress + Sharing (G1–G2, H1–H4)

| ID | Screen | Implementation |
| --- | --- | --- |
| G1 | Recipes tab | Search (combined ingredients), Fits today / slot / Under 15 min / High-protein / Favourites chips, diet chips from profile, premium locks, favourite hearts |
| G2 | Recipe detail | Time/difficulty, diet badges, fits-your-day bar, servings stepper, nutrition tiles, ingredients, method, Add to slot |
| H1 | Progress tab | Lost / % to goal / streak stats, weight-trend chart with goal line, milestones 25/50/75/100, streak calendar |
| H2 | Milestone reached | Celebration sheet: % badge, kg down, start → now, Share my milestone |
| H3 | 7-day streak | Celebration sheet: flame, reward unlocked, Share my streak |
| H4 | Share card maker | Streak/Milestone/Vision (premium) cards, show-weight (off by default) / show-% toggles, view-shot PNG + system share sheet |

Seed catalogue: 28 recipes, rounded estimates from standard reference
portions, source note per recipe, pending dietitian review (full 100–150
with licensed photos is a content task). Recipe photos are icon tiles until
licensed images exist. Share targets use the system share sheet rather than
per-app buttons.

## M9 — Profile / privacy / compliance (I1–I4)

| ID | Screen | Implementation |
| --- | --- | --- |
| I1 | Profile tab | Avatar/name/member-since, Premium pill, My plan, Food preferences, Meal times and reminders (I2), Units, Appearance, Subscription (I3), See Premium, Privacy and data (I4), Help and feedback, version, Log out |
| I2 | Reminders | Done in M3, integrated |
| I3 | Subscription | Done in M7, integrated |
| I4 | Privacy and data | Private-by-default banner, Download my data (JSON via `export-data` Edge Function + share sheet), Keep food photos / Personalised suggestions / Analytics consent toggles saved to profile, Delete account (double confirm → `delete-account` Edge Function, cascade), Privacy policy / Terms links |

Legal drafts in `docs/legal/` (privacy policy DRAFT pending counsel, Play
Health + Data-safety checklist). Deviations: Units/Appearance rows are
display-only in v1 (units set in onboarding; appearance follows system —
dark completion is M10); policy/terms URLs are placeholders until the
website pages exist.

## M10 — Hardening (J1–J3 audit, dark mode, accessibility)

- J1 lock-screen notifications: reminder copy from domain reminder plan
  (meals/water/weigh-in/streak), quiet hours respected, no weight/health
  details in notification text.
- J2 AI failure: done M4. J3 offline: done M3 (banner + queued sync).
- Dark mode: full dark palette (same token keys), live palette proxy
  (`src/lib/theme.ts`), scheme-aware status bar/tab bar, root remount on
  scheme change. Correct on launch; a live system-theme switch applies to
  inline styles immediately and StyleSheet surfaces after restart.
- Accessibility: all 136 Pressables carry accessibility labels/roles;
  segment touch targets raised to 44pt; font scaling left enabled
  everywhere (no allowFontScaling=false); charts/calendar carry labels.
- Release: `docs/RELEASE-CHECKLIST.md`; EAS profiles verified
  (development dev-client, preview APK, production AAB + internal track).
