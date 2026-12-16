# Shapeward — Developer specification (MVP v1.0, React Native)

| | |
|---|---|
| **Product** | Shapeward — visual, motivational diet companion |
| **Framework** | React Native with Expo (TypeScript) — one codebase for Android and iOS |
| **v1.0 release** | **Android (Google Play) only.** iOS is a later release from the same codebase (see §20) |
| **Form factor** | Phones, portrait |
| **Companion files** | `Shapeward-MVP-Stitch-Prompts.md` (screen designs, IDs A1–J3) |
| **Status** | Draft for build — Dec 2026 |

**Positioning:** "Other apps count your calories. Shapeward shows you who you're becoming — and tells you what to eat next."

---

## 0. How to use this document

This spec is written to be handed to AI coding agents and developers. Rules for anyone building from it:

1. **Screen IDs** (A1, B8, C2, …) refer to the Stitch designs. Match layout, copy and states to those designs.
2. **Sections 7–9 contain exact formulas and contracts.** Implement them exactly; every formula has test vectors in §16.
3. **Never hard-code** prices, AI model names, quotas or copy that may change. They live in Remote Config or the backend (§12).
4. **iOS-ready from day one:** every library and pattern chosen must work on both Android and iOS. No Android-only native code unless §20 allows it.
5. **Build in the milestone order in §18.** Each milestone ends with its acceptance criteria passing.
6. When something is unclear, choose the simplest option that satisfies the acceptance criteria and record it in §19 (Open decisions).

---

## 1. MVP scope

### In v1.0
| Area | Features | Screens |
|---|---|---|
| Onboarding | Goal, profile, activity, food preferences, health notes, body status, safe target with unsafe-goal block, diet style, daily schedule, promises, avatar builder, future body preview, paywall, plan summary, account, notifications | A1–A2, B1–B18 |
| Today | Next meal card, calorie ring, macros, water, meal timeline, day states (Day 1, normal, complete, over target), change meal (Free/Premium) | C1–C6 |
| Logging | Text logging (AI), photo logging (AI), recents, favourites, edit/delete, water, weigh-in | D1–D8 |
| Menu scan | Camera, AI ranking of dishes, Free weekly limit | E1–E3 |
| Vision | Free static preview, Premium live projection, two futures, weekly pace update | F1–F5 |
| Recipes | Curated catalogue (100–150), filters, detail, add to day | G1–G2 |
| Progress | Weight chart with projection, milestones, streak calendar, celebrations, share cards | H1–H4 |
| Profile | Settings, reminders, subscription, privacy and data, account deletion | I1–I4 |
| System | Push notifications, AI failure state, offline state | J1–J3 |

### Not in v1.0 (do not build)
Face/body photo generation, AI coach chat, fridge scan, household/family plan, event mode, fasting modes, barcode scanning, Health Connect / Apple Health sync, progress photo vault, body measurements, levels/XP, GLP-1 mode, languages other than English, iOS release.

**Architectural note:** keep the code ready for fridge scan, fasting modes and iOS (same AI pipeline, same meal engine, same shared domain package), but ship nothing user-visible for them.

---

## 2. Platform targets

| Setting | Value | Reason |
|---|---|---|
| Framework | Expo (latest stable SDK at project start; SDK 57 or later) on React Native New Architecture | Expo manages native builds for Android and iOS; New Architecture is required by current libraries |
| Language | TypeScript, `strict: true` | Shared with the backend; safer for agent-written code |
| Workflow | Expo **development builds** (Continuous Native Generation with config plugins). Not Expo Go | Firebase, RevenueCat and 3D need native modules |
| Android `minSdkVersion` | 26 (Android 8.0) via `expo-build-properties` | Covers the vast majority of devices; simpler camera/3D support |
| Android `targetSdkVersion` / `compileSdkVersion` | 36 (Android 16) | Google Play requires new apps to target API 36 from 31 Aug 2026; current Expo SDKs target 36 |
| iOS deployment target (for later) | Expo SDK default (iOS 16.4+ on current SDKs) | Set when iOS work starts |
| Edge-to-edge | Always on (Android 16 requirement) | Use safe-area insets everywhere |
| Orientation | Portrait only | Design is portrait |
| Distribution | Google Play only in v1.0 | Play Billing required for subscriptions |
| Min device | 3 GB RAM, OpenGL ES 3.0 | 3D avatar; fallback in §9.5 |

---

## 3. Tech stack

### 3.1 Mobile app (Expo / React Native)
| Concern | Choice |
|---|---|
| Project | Expo, TypeScript, EAS (Build, Submit, Update) |
| Navigation | Expo Router (file-based, typed routes) |
| Server state | TanStack Query (caching, retries, offline-aware mutations) |
| Client state | Zustand (small stores: onboarding draft, UI flags) |
| Forms & validation | React Hook Form + Zod (Zod schemas shared from `packages/domain`) |
| Styling | Design tokens in `packages/ui` + React Native `StyleSheet` (no runtime CSS-in-JS); optional NativeWind only if the team prefers |
| Animation | React Native Reanimated + Gesture Handler (sliders, sheets, ring animations) |
| Bottom sheets | `@gorhom/bottom-sheet` |
| Lists | FlashList |
| Graphics (rings, charts) | React Native Skia; charts with Victory Native (Skia-based) |
| Celebrations | `lottie-react-native` |
| 3D avatar | `@react-three/fiber/native` + `three` + `expo-gl`, loading GLB with morph targets (`useGLTF`) |
| Camera | `react-native-vision-camera` (falls back to `expo-camera` if issues) |
| Image processing | `expo-image-manipulator` (resize/compress, drops EXIF on re-encode) |
| Images | `expo-image` |
| Share cards | `react-native-view-shot` (render card → PNG) + `expo-sharing` |
| Local database | `expo-sqlite` + Drizzle ORM (recipe catalogue, recents, favourites cache) |
| Key-value storage | `react-native-mmkv` (fast prefs, flags) |
| Secure storage | `expo-secure-store` (tokens if any) |
| Firebase | React Native Firebase (`@react-native-firebase/*`): app, auth, firestore, functions, storage, messaging, remote-config, crashlytics, analytics, app-check |
| Google sign-in | `@react-native-google-signin/google-signin` → Firebase Auth credential |
| Subscriptions | RevenueCat `react-native-purchases` (Play Billing now, App Store later) |
| Local notifications | `expo-notifications` (scheduling, channels, permissions) |
| Fonts | `expo-font` with Plus Jakarta Sans and Inter bundled (SIL Open Font License) |
| Network status | `@react-native-community/netinfo` |
| Dates | `date-fns` + `date-fns-tz` |
| Logging | Crashlytics breadcrumbs; `console` stripped in production |

### 3.2 Backend (Firebase / Google Cloud)
| Concern | Choice |
|---|---|
| Auth | Firebase Authentication (Google, email link; Apple added with iOS) |
| Database | Cloud Firestore (offline persistence on, default in RN Firebase) |
| Server logic | Cloud Functions for Firebase (2nd gen), TypeScript, Node LTS |
| AI | Gemini vision model on Vertex AI, called **only** from Cloud Functions |
| Validation | Zod (shared schemas from `packages/domain`) |
| File storage | Cloud Storage for Firebase — temporary uploads only (§14) |
| Push | Firebase Cloud Messaging (also delivers to iOS via APNs later) |
| Config/flags | Firebase Remote Config |
| Crash reporting | Firebase Crashlytics |
| Analytics | Google Analytics for Firebase |
| Abuse protection | Firebase App Check: Play Integrity (Android), App Attest (iOS later) |
| Subscriptions | RevenueCat (webhooks → Cloud Function → Firestore) |
| Nutrition reference | USDA FoodData Central API (server-side, cached) |
| Region | `europe-west1` for Functions, Firestore, Storage (EU data residency helps GDPR); revisit if the main market is the US |

### 3.3 Tooling
| Concern | Choice |
|---|---|
| Repo | GitHub monorepo with pnpm workspaces + Turborepo |
| Builds | EAS Build (`development`, `preview`, `production` profiles) |
| Store upload | EAS Submit → Google Play (internal → closed → production) |
| Over-the-air fixes | EAS Update for JavaScript-only fixes (never to change pricing, permissions or native code; follow store policies) |
| CI | GitHub Actions: typecheck, lint, unit tests, Firestore rules tests, Functions deploy, EAS build triggers |
| Quality | TypeScript strict, ESLint, Prettier |
| Environments | Firebase projects `shapeward-dev` and `shapeward-prod`; app variants via `app.config.ts` (`APP_VARIANT=dev|prod`) with different package names |

---

## 4. Architecture

### 4.1 Overview
```
┌────────────── Mobile app (Expo / React Native, TypeScript) ──────────────┐
│ app/ (Expo Router screens)  →  features/* (hooks, components)             │
│        │                                                                  │
│ packages/domain  (pure TS: formulas, engines, gating, Zod schemas)        │
│        │          ▲ shared with Cloud Functions                           │
│ data layer: repositories                                                  │
│   ├── RN Firebase Firestore (user data, offline persistence)              │
│   ├── expo-sqlite + Drizzle (recipe catalogue, caches)                    │
│   ├── MMKV (prefs)                                                        │
│   ├── RN Firebase Functions (AI + quota calls)                             │
│   └── RevenueCat (entitlements)                                           │
└───────────────────────────────────────────────────────────────────────────┘
                 │ callable functions (Auth + App Check)
┌──────────────────────── Cloud Functions (TypeScript) ─────────────────────┐
│ analyzeText · analyzePhoto · scanMenu · getUploadUrl                       │
│ revenuecatWebhook · weeklyPaceJob · exportData · deleteAccount             │
│   ├── packages/domain (same projection + ranking code as the app)          │
│   ├── quota check (server-only Firestore docs)                             │
│   ├── Vertex AI Gemini (structured JSON output)                            │
│   └── USDA FoodData Central (grounding, cached)                            │
└────────────────────────────────────────────────────────────────────────────┘
```

**Key principle:** all business logic (calculations, next-meal engine, projection engine, gating, menu ranking) lives once in `packages/domain`, is unit-tested once, and is used by both the app and the Cloud Functions. The iOS app later reuses it unchanged.

### 4.2 Monorepo layout
```
/apps/mobile                 Expo app
  /app                       Expo Router routes (screens)
    /(onboarding)            A1–B18
    /(tabs)/today            C1–C4
    /(tabs)/recipes          G1–G2
    /(tabs)/vision           F1–F5
    /(tabs)/progress         H1–H4
    /(tabs)/profile          I1–I4
    /log, /menu-scan, /paywall, /sheets/*   modals and sheets
  /src/features/*            feature hooks, components, view logic
  /src/data/*                repositories (firestore, sqlite, functions, billing)
  /src/lib/*                 notifications, analytics, avatar renderer, camera
  /assets                    fonts, avatar GLBs, fallback images, lottie, recipe images
/packages/domain             pure TypeScript (no React, no Firebase imports)
/packages/ui                 design tokens, theme, shared components
/packages/config             eslint, tsconfig, prettier presets
/functions                   Cloud Functions (imports packages/domain)
/assets-src                  Blender sources, recipe JSON, licences
/docs                        this spec, Stitch prompts, ADRs
```

### 4.3 Patterns
- **Screens** are thin: they compose feature components and call feature hooks.
- **Feature hooks** (`useToday()`, `useLogText()`, …) combine TanStack Query (server data), Zustand (local UI state) and domain functions, and return a typed view model with explicit states: `loading | content | empty | error | offline | locked`.
- **Repositories** are the only code that imports Firebase/SQLite/RevenueCat. Domain code never imports them.
- **Platform differences** go in `*.android.ts` / `*.ios.ts` files only when unavoidable (see §20).

### 4.4 Offline behaviour (J3)
- Works offline: viewing Today, water, weigh-in, marking suggested meals Done, editing entries, recipes, Vision (cached projection).
- Needs internet: text/photo AI logging, menu scan, purchases, account actions.
- Firestore offline persistence queues writes. NetInfo drives the J3 banner. TanStack Query `onlineManager` is wired to NetInfo so AI mutations pause and show "Needs internet".

---

## 5. Design system implementation (`packages/ui`)

### 5.1 Colour tokens
```ts
export const colors = {
  light: {
    evergreen: '#1F6F5C',   // primary; text on it = white
    coral: '#FF7A59',       // CTA; text on it = ink (never white)
    lime: '#C6F24E',        // progress/premium; text on it = ink
    ink: '#14201C',
    slate: '#5B6B66',
    mist: '#F6F8F4',        // background
    surface: '#FFFFFF',
    line: '#E2E8E4',
    evergreenTint: '#D8F3EA', coralTint: '#FFEDE9', limeTint: '#F1FBD3',
    fitGood: '#2E9E6B', fitGoodTint: '#E6F4EC',
    fitMid: '#F2A93B',  fitMidTint: '#FDF3E1',
    fitLow: '#C2333F',  fitLowTint: '#FBEAEA',
    protein: '#E0607E', carbs: '#F2B544', fat: '#6C8CFF', water: '#38BDF8',
  },
  dark: {
    background: '#0E1513', surface: '#17211E', primary: '#4FD1A5',
    accent: '#FF8E72', text: '#E8EEEA', textSecondary: '#9AABA5',
    // other roles reuse light values unless contrast fails; test in §16
  },
} as const;
```
Rules: going over calories uses `fitMid` (amber), never `fitLow`. `fitLow` is only for "not a great fit" foods and form errors. No colours outside this file.

### 5.2 Typography
| Token | Font | Size / weight |
|---|---|---|
| h1 / h2 / h3 | Plus Jakarta Sans | 28 / 22 / 18, 700 / 700 / 600 |
| body / small / caption | Inter | 16 / 14 / 12, 400 (500 for labels) |
| numberXL / numberL | Inter, `fontVariant: ['tabular-nums']` | 56 / 40, 600 |

Body text never below 16. Support system font scaling up to 200% (`allowFontScaling` on; `maxFontSizeMultiplier` 2 on numbers only) without clipping primary actions.

### 5.3 Shape and spacing
Spacing: 4, 8, 12, 16, 20, 24, 32, 40. Screen padding 20. Radius: card 20, button 14, input 12, chip 999. Min touch target 48. Shadows: subtle, elevation ≤ 2.

### 5.4 Shared components (build first, with a component gallery screen)
`PrimaryButton` (coral), `SecondaryButton` (Evergreen outline), `TextButton`, `Chip` (selectable/filter/diet), `PremiumBadge`, `LockedOverlay`, `CalorieRing` (Skia), `MacroBar`, `WaterGlassRow`, `NextMealCard`, `MealTimelineItem`, `FoodRow` (kcal range + portion S/M/L), `Sheet` (gorhom wrapper), `OnboardingScaffold` (progress bar + back + fixed CTA), `StatTile`, `EmptyState`, `UpgradeSheet`, `Disclaimer`, `UndoToast`, `Avatar3D` (§9).

### 5.5 Accessibility
- All text pairs ≥ 4.5:1 contrast.
- `accessibilityLabel` on every icon button; `CalorieRing` exposes "750 kilocalories left of 1,900".
- Respect reduced motion (`AccessibilityInfo.isReduceMotionEnabled`): skip confetti and morph animations.
- Screen reader order matches visual order; bottom sheets trap focus.

---

## 6. Data model (Firestore)

All user data lives under `users/{uid}`. Dates are strings `yyyy-MM-dd` in the **user's local time zone** (stored on the profile). Types below are defined as Zod schemas in `packages/domain/schemas` and used by the app, Functions and security-rule tests.

```
users/{uid}
  displayName: string
  createdAt: timestamp
  timeZone: string                       // e.g. "Europe/London"
  units: { weight: "kg"|"lb", height: "cm"|"ftin", water: "ml"|"oz" }
  profile: {
    birthYear: number, sexForCalc: "female"|"male"|"unspecified",
    heightCm: number, startWeightKg: number,
    activity: "sedentary"|"light"|"active"|"very_active",
    goalType: "lose"|"maintain"|"gain"|"lean_muscle",
    dietPrefs: ("halal"|"vegetarian"|"vegan"|"pescatarian"|"gluten_free"|"dairy_free"|"kosher")[],
    allergens: string[],                 // peanuts, tree_nuts, dairy, eggs, gluten, shellfish, soy, fish, ...
    dislikes: string[],
    healthFlags: ("t2_diabetes"|"thyroid"|"pcos"|"high_bp"|"pregnant_or_breastfeeding")[],
    dietStyle: "balanced"|"higher_protein"|"lower_carb"|"moderate_carb"|"plant_protein",
    schedule: { wake: "07:00", sleep: "23:00",
                meals: { slot: Slot, time: "08:00", enabled: boolean }[] }
  }
  plan: {                                // computed by packages/domain (§7)
    targetWeightKg, startDate, paceKgPerWeek, dailyKcal,
    macros: { proteinG, carbsG, fatG, fibreG },
    waterMl, waterGlasses, goalDate, version
  }
  avatar: { sexBase: "f"|"m", skinTone: 0-7, bodyShape: "A"-"E",
            clothing: "athletic"|"relaxed"|"modest", hijab: boolean, hair: 0-5 }
  streak: { current, best, lastLoggedDate }
  consents: { healthData: timestamp, analytics: boolean, personalisation: boolean, keepPhotos: boolean }
  notificationPrefs: { ... mirrors I2 ... }

users/{uid}/days/{yyyy-MM-dd}
  kcalEaten, proteinG, carbsG, fatG, fibreG, waterMl, complete: boolean, overBy

users/{uid}/foodLogs/{logId}
  date, slot: "breakfast"|"lunch"|"snack"|"dinner"|"evening_snack"
  source: "suggested"|"text"|"photo"|"menu"|"recipe"|"recent"|"favourite"
  items: [{ name, portion: "S"|"M"|"L", grams?, kcalLow, kcalHigh, kcal,
            proteinG, carbsG, fatG, fibreG, confidence: "high"|"medium"|"low" }]
  totalKcal, createdAt, recipeId?

users/{uid}/weighIns/{yyyy-MM-dd}      weightKg, createdAt
users/{uid}/favourites/{id}            saved foods/meals/recipes
users/{uid}/projection/current         cached output of §9.3

// Server-only (rules deny client writes; entitlements readable by owner)
quota/{uid}         photo: { date, used }, menu: { isoWeek, used }
entitlements/{uid}  premium, productId, store: "play"|"app_store", expiresAt, inTrial, updatedAt

// Global, read-only to clients
recipes/{recipeId}  (also bundled into SQLite on first launch)
config/legal        policy versions
```

**Daily totals:** the food-log write and the `days/{date}` update happen in one Firestore batch so Today reads a single document.

**Security rules (summary):** owner-only access to `users/{uid}/**`; type and range validation (weight 25–350 kg, kcal 0–5,000 per log); `quota/*` server-only; `entitlements/*` server-write, owner-read; `recipes/*` read-only. Rules tested with the emulator in CI.

---

## 7. Core calculations (`packages/domain/health`)

Pure TypeScript functions with no side effects. All constants in `constants.ts`, overridable via Remote Config.

### 7.1 BMI and healthy range
```
bmi = weightKg / heightM²
healthyMinKg = 18.5 × heightM²   (round to whole kg)
healthyMaxKg = 24.9 × heightM²
bands: <18.5 Underweight · 18.5–24.9 Healthy · 25–29.9 Overweight · ≥30 Obese
```

### 7.2 Energy (Mifflin-St Jeor)
```
age = currentYear − birthYear
BMR_male   = 10×kg + 6.25×cm − 5×age + 5
BMR_female = 10×kg + 6.25×cm − 5×age − 161
BMR_unspecified = average of the two
activityFactor: sedentary 1.2 · light 1.375 · active 1.55 · very_active 1.725
TDEE = BMR × activityFactor        (display rounded to nearest 10)
```

### 7.3 Goal pace, safety and daily target
```
KCAL_PER_KG = 7700
defaultPace (lose) = 0.5 kg/week
maxSafePace = min(1.0, 0.01 × currentWeightKg) kg/week
gain: default 0.25, max 0.5 kg/week

requestedPace = |currentKg − targetKg| / weeksUntil(requestedDate)
if requestedPace > maxSafePace → UNSAFE (B9: block Continue; offer defaultPace date)

dailyDelta = pace × KCAL_PER_KG / 7
lose:  dailyKcal = TDEE − dailyDelta
gain:  dailyKcal = TDEE + dailyDelta
maintain / lean_muscle: dailyKcal = TDEE (lean_muscle uses higher_protein macros)

kcalFloor = female 1,200 · male 1,500 · unspecified 1,400
if dailyKcal < kcalFloor → raise to floor; recompute pace and goalDate from the floor
dailyKcal rounded to nearest 50
goalDate = startDate + ceil(|currentKg − targetKg| / pace × 7) days
```

**Hard safety rules (no UI override):**
- Target below `healthyMinKg` is not selectable (picker stops with the B8 message).
- BMI < 18.5 → "lose weight" unavailable; offer maintain/gain.
- `pregnant_or_breastfeeding` → no weight-loss target; plan = maintain with a doctor note.
- Users must be 18+ (age gate on B2).

### 7.4 Macros
| Diet style | Protein | Carbs | Fat |
|---|---|---|---|
| balanced | 25% | 45% | 30% |
| higher_protein | 1.8 g/kg (cap 35% kcal) | remainder × 0.6 | remainder × 0.4 |
| lower_carb | 30% | 25% | 45% |
| moderate_carb | 25% | 40% | 35% |
| plant_protein | 25% | 45% | 30% (recipe filter = plant-based) |

Protein & carbs ÷ 4 kcal/g, fat ÷ 9. Fibre: 14 g per 1,000 kcal, minimum 25 g.

### 7.5 Water
```
waterMl = clamp(33 × currentWeightKg, 1500, 3500), rounded to nearest 250
waterGlasses = waterMl / 250
```
Pacing: expected by time t = waterMl × (t − wake) / ((sleep − 1h) − wake). If logged < expected − 1 glass → "N more glasses before {time} to stay on track".

### 7.6 Meal budgets
Default split of `dailyKcal`: breakfast 25%, lunch 35%, afternoon snack 10%, dinner 30% (evening snack takes 5% from dinner when enabled). Disabled slots redistribute proportionally. After a slot is logged, remaining kcal is re-split across remaining slots by their original weights.

### 7.7 Streak
- A day counts if ≥ 1 food log **or** ≥ 1 water log on that local date.
- First log of a new date: if `lastLoggedDate == yesterday` → `current + 1`, else `current = 1`.
- Going over calories never affects the streak (C4).

---

## 8. AI services (Cloud Functions)

### 8.1 Common rules
- All AI calls go **through Cloud Functions**. No AI keys or model calls in the app.
- Every function requires Firebase Auth + App Check.
- Model IDs, temperature and prompts come from server config / Remote Config (`ai_model_vision`, `ai_model_text`); default = current Gemini Flash-class vision model on Vertex AI. Model versions are retired regularly — never hard-code.
- Use **structured output** (JSON schema) and validate with the shared Zod schema. On failure: retry once, then return `AI_UNREADABLE` (J2).
- Timeout 20 s. App shows progress after 1 s and a cancel option after 8 s.
- Failed or unreadable results **do not** consume quota.
- Log latency, token usage and errors only — no images, no food text.

### 8.2 Quota and entitlement middleware
```
isPremium = entitlements/{uid}.premium && expiresAt > now
if !isPremium:
  photo: limit = RC.free_photo_per_day (default 3); key = user local date
  menu:  limit = RC.free_menu_per_week (default 1); key = ISO week in user tz (resets Monday 00:00)
  if used >= limit → QUOTA_EXCEEDED (app shows D5 / E3)
on success → increment in a Firestore transaction
```
Text logging: unlimited for everyone, rate-limited to 60 calls/hour/user.

### 8.3 Image handling
- App resizes to max 1024 px long edge, JPEG 0.8, with `expo-image-manipulator` (re-encoding removes EXIF including location).
- Upload via `getUploadUrl` to `uploads/{uid}/{uuid}.jpg`; the function analyses then **deletes the file immediately**. Storage lifecycle deletes anything in `uploads/` older than 24 h as a backstop.
- If `keepPhotos` is on, the app keeps a compressed copy on the device only (not in the cloud) in v1.0.

### 8.4 `analyzeText` (D2)
**Request**
```json
{ "text": "chicken wrap and a latte", "slot": "lunch", "locale": "en-GB",
  "dietPrefs": ["halal"], "allergens": ["peanuts"] }
```
**Response**
```json
{ "items": [
    { "name": "Chicken wrap", "portion": "M", "grams": 220,
      "kcalLow": 420, "kcalHigh": 480, "kcal": 450,
      "proteinG": 28, "carbsG": 45, "fatG": 16, "fibreG": 4,
      "confidence": "medium", "assumptions": ["standard tortilla", "grilled chicken"] },
    { "name": "Latte (whole milk)", "portion": "M", "grams": 350,
      "kcalLow": 150, "kcalHigh": 190, "kcal": 170 } ],
  "editableAssumptions": [ { "item": 1, "label": "Milk", "options": ["whole","semi","oat","skim"] } ] }
```
**Pipeline:** model parses items, portions and grams → look up the best USDA FoodData Central match per item (cached in `fdcCache/{normalizedName}`) → if FDC kcal/100 g × grams differs from the model's `kcal` by > 25 %, widen the range to include both and set confidence `low`. Portion multipliers S/M/L = 0.7 / 1.0 / 1.4, applied in the app.

### 8.5 `analyzePhoto` (D3–D4, J2)
Request: `{ "uploadPath", "slot", "locale", "dietPrefs", "allergens" }`.
Response: same `items[]` as 8.4, plus `boundingBox` per item (normalised 0–1) for on-photo labels, and `imageQuality: "ok"|"blurry"|"no_food"`. No usable items → `AI_UNREADABLE` (J2), quota not consumed.

**Prompt requirements (8.4 and 8.5):** estimate typical home/restaurant portions; always return ranges; include hidden calories (oil, sauces, dressings) in the range; flag the user's listed allergens if likely present; never comment on body, weight, or "good/bad" food.

### 8.6 `scanMenu` (E1–E3)
Request: `{ "uploadPath", "slot", "remainingKcal": 720, "dietPrefs", "allergens", "dislikes", "dietStyle" }`.
1. **Model** extracts dishes: `{ name, description?, kcalLow, kcalHigh, proteinG, carbsG, fatG, likelyAllergens[], dietFlags[], tips[] }`.
2. **Server ranking** with `packages/domain/menuRanking` (same scoring as §8.7): exclude dishes that conflict with diet prefs; any dish likely containing a listed allergen goes to "Not a great fit" with the reason; score the rest → `topPicks[3]`, `moderate[]`, `notGreatFit[]`.

**Mandatory allergen copy on E2:** "Menus don't always list every ingredient. If you have an allergy, always check with staff." Never label a dish "safe" for an allergy.

### 8.7 Next-meal engine (`packages/domain/nextMeal`, runs on device)
Deterministic, no AI call.

**Candidates:** catalogue recipes + favourites + recent meals, filtered by slot, every diet pref satisfied, no listed allergen, no dislike in ingredients. Free users: suggestions only from `tier: "free"` recipes.

**Score (0–100):**
```
budget   = slot budget remaining (§7.6)
fitKcal  = 40 × max(0, 1 − |recipeKcal − budget| / budget)
fitProt  = 25 × min(1, recipeProtein / max(1, proteinLeftForSlot))
fav      = 15 if favourite; 8 if eaten in last 30 days
variety  = −20 if eaten in last 3 days; −10 if in last 7
quick    = 5 if ≤ 15 min and slot is breakfast/lunch
over     = −50 if recipeKcal > budget × 1.25
score    = fitKcal + fitProt + fav + variety + quick + over
```
Labels: ≥ 75 "Best fit", 55–74 "Good fit", < 55 hidden. Card = top score; C5 = next 3; C6 (Free) = 1 unlocked + 2 locked previews.

**Next slot:** first enabled, unlogged slot whose time is within −60 min to +3 h of now; otherwise the next upcoming slot; after the last slot, tomorrow's breakfast (C3).

---

## 9. Vision (future body)

### 9.1 Assets (v1.0)
- One base body per `sexBase` (f, m) as **glTF 2.0 / GLB with morph targets**:
  - `weight` (0 = BMI 18.5 shape, 1 = BMI 40 shape)
  - `shapeA`…`shapeE` (one active at a time, 0–1)
- Skin tone = skin material base colour (8 presets). Clothing = 3 mesh variants (athletic, relaxed, modest) with the same morph targets; hijab = separate mesh on the head bone; hair = 6 meshes.
- Stylized look, neutral pose, no facial expression changes.
- Budget: ≤ 25k triangles per complete avatar, ≤ 4 MB per base GLB including clothing; textures 1024 px (compressed).
- Source: commission a 3D artist, or build from a parametric human generator in Blender whose output is licensed for commercial use. Record every asset licence in `/assets-src/LICENSES.md`.

### 9.2 BMI → morph mapping
```
weightMorph = clamp((bmi − 18.5) / (40 − 18.5), 0, 1)
```
Now = BMI of current trend weight. Goal = BMI of target (≥ 18.5 by §7.3). Month stops = projected weight at that date.

### 9.3 Projection engine (`packages/domain/projection`)
```
trendWeight  = exponential moving average of weigh-ins, α = 0.25, seeded with startWeightKg
observedPace = slope of linear regression of trendWeight over the last 21 days (kg/week);
               needs ≥ 3 weigh-ins spanning ≥ 10 days
intakePace   = (TDEE − avgKcal) × 7 / 7700 over the last 7 days, counting only days
               with ≥ 2 food logs; needs ≥ 4 such days
blendedPace  = both available → 0.6 × observedPace + 0.4 × intakePace
               one available  → that one
               none           → plan.paceKgPerWeek
display clamp: [−0.25, maxSafePace]
projectedGoalDate = today + (trendWeight − targetKg) / blendedPace weeks
  if blendedPace ≤ 0.05 → show "Your pace has paused" message, no date
Month stops: trendWeight − blendedPace × weeksUntil(stop)
```
**Two futures (F3):** "Your plan" uses `plan.paceKgPerWeek`; "Your last 7 days" uses `intakePace`. If `intakePace` is unavailable, hide the button and show "Log 4 days to unlock this view".

**"Why it changed" (F2):** up to 3 true statements from: days logged this week, protein goal days, average kcal vs target, water goal days, weigh-ins.

### 9.4 Weekly pace update (F4/F5)
`weeklyPaceJob` (scheduled Cloud Function) runs Monday 06:00 per time-zone bucket, recomputes §9.3 with the **same `packages/domain` code**, writes `projection/current`, compares with last week's goal date and sends one FCM push: positive (F4) if earlier/same, gentle (F5) if later. Free users get a teaser push that opens F1.

### 9.5 Rendering (React Three Fiber) and fallback
- `Avatar3D` component: `<Canvas>` from `@react-three/fiber/native`, GLB loaded with `useGLTF`, morph influences driven by a Reanimated shared value from the Now/Goal slider. Target 60 fps (minimum 30) on a mid-range Android test device.
- Load assets once and cache; dispose geometries/materials on unmount; keep one GL context per screen.
- **Fallback:** if `expo-gl` fails to initialise or the first frame takes > 1.5 s, use **pre-rendered WebP images** and cross-fade between weight steps. Rendering every combination isn't feasible, so the fallback set is 10 weight steps × 2 bases × 3 clothing styles × 3 skin-tone groups, generated at build time from the same 3D assets.
- If 3D performance on target devices is not acceptable by the end of M6, switch the renderer to `react-native-filament` behind the same `Avatar3D` interface (decision §19).
- Every Vision surface shows the `Disclaimer` component.

### 9.6 Free vs Premium on Vision
| | Free (F1, B14) | Premium (F2–F5) |
|---|---|---|
| Now vs Goal slider | ✅ static | ✅ live |
| Month 1 / Month 3 stops | Locked overlay | ✅ |
| Live pace card, why it changed | — | ✅ |
| Two futures | — | ✅ |
| Weekly push | Teaser | Full |

---

## 10. Subscriptions and gating

### 10.1 Products (Google Play now, App Store later — same IDs where possible)
| Product ID | Type | Price (default, set in store console) | Trial |
|---|---|---|---|
| `shapeward_premium_yearly` | Auto-renewing, 1 year | $59.99 | 7-day free trial |
| `shapeward_premium_monthly` | Auto-renewing, 1 month | $9.99 | none |

- RevenueCat entitlement `premium`; offering `default` with both packages.
- Prices are **never** hard-coded; read localised prices from RevenueCat offerings.
- Regional pricing set in Play Console (decision §19).

### 10.2 Entitlement flow
1. App reads `CustomerInfo` from `react-native-purchases` for instant UI.
2. RevenueCat webhook → `revenuecatWebhook` → writes `entitlements/{uid}` (server truth for quotas).
3. RevenueCat app user ID = Firebase `uid` (`Purchases.logIn(uid)` after sign-in).
4. Handle purchase, restore, trial start/conversion, renewal, cancellation, billing grace period (keep Premium), expiry.

### 10.3 Feature gating matrix (`packages/domain/gating`)
| Feature | Free | Premium |
|---|---|---|
| Onboarding, targets, safety | ✅ | ✅ |
| Today, water, weight, streak, reminders | ✅ | ✅ |
| Text logging | Unlimited | Unlimited |
| Photo logging | 3/day | Unlimited |
| Menu scan | 1/week | Unlimited |
| Next meal card | 1 suggestion | + alternatives (C5) and full-day plan |
| Vision | Static Now vs Goal | Live projection, timeline, two futures |
| Recipes | `tier: free` (≈20) | All |
| Share cards | Streak, Milestone | + Vision card |
| Safety, privacy, ranges | ✅ always | ✅ always |

Single entry point: `canUse(feature, entitlement, quotaState)`.

### 10.4 Paywall triggers and frequency
| Trigger | Screen |
|---|---|
| End of onboarding after B14 | B15 (full paywall) |
| Tap a locked Month stop / "Unlock live projection" | Full paywall |
| 4th photo of the day | D5 |
| 2nd menu scan in a week | E3 |
| Change meal (Free) | C6 inline |
| 7-day streak (Free, never trialled) | H3 reward offer |

Max one contextual upgrade sheet per day (except when the user taps a locked item); never while saving a log; "Not now" always visible; trial shown only when RevenueCat reports eligibility.

---

## 11. Notifications

### 11.1 Channels (Android) / categories
`meals`, `water`, `weighin`, `streak`, `progress`, `account` — created with `expo-notifications` `setNotificationChannelAsync`; each toggleable in I2.

### 11.2 Local reminders (`expo-notifications`)
- Meal reminders: daily repeating triggers at each enabled slot time. On app open/foreground and after logging, cancel today's reminder for slots already logged.
- Water nudges: schedule up to 3 one-off notifications per day at checkpoints (e.g. 11:00, 15:00, 19:00) and **re-evaluate on every app open and water log** — cancel if the user is on track. Content is set at schedule time from the §7.5 pacing formula.
- Streak reminder: 21:00 local, cancelled once anything is logged that day.
- Weigh-in: user-chosen days and time.
- Quiet hours: never schedule between sleep and wake.
- Re-schedule everything on app start, time-zone change and settings change (single `rescheduleAll()` function).
- Do not request exact-alarm permissions.
- Android 13+: request notification permission only after the B18 pre-prompt.

### 11.3 Server pushes (FCM via `@react-native-firebase/messaging`)
Weekly pace update (§9.4) and trial-ending reminder (2 days before trial end, triggered by RevenueCat event). Store FCM token on `users/{uid}/devices/{tokenHash}`.

---

## 12. Remote Config keys

| Key | Default |
|---|---|
| `ai_model_vision` / `ai_model_text` | current Gemini Flash-class model IDs |
| `free_photo_per_day` | 3 |
| `free_menu_per_week` | 1 |
| `kcal_floor_female` / `_male` / `_unspecified` | 1200 / 1500 / 1400 |
| `default_pace_lose` | 0.5 |
| `paywall_variant` | "A" |
| `show_streak_trial_offer` | true |
| `recipe_catalogue_version` | 1 |
| `min_supported_app_version` | 1 (force-update screen if higher) |

---

## 13. Recipe catalogue

- 100–150 recipes for v1.0, international and diverse, fully tagged.
- Source JSON in `/assets-src/recipes/` → bundled with the app → loaded into SQLite on first launch → refreshed from Firestore `recipes` when `recipe_catalogue_version` increases.
- Schema (Zod in `packages/domain/schemas/recipe.ts`):
```json
{ "id": "salmon-quinoa-lemon-greens", "title": "Salmon with quinoa and lemon greens",
  "slots": ["lunch","dinner"], "timeMin": 20, "difficulty": "easy",
  "servingsBase": 1, "kcal": 560, "proteinG": 34, "carbsG": 48, "fatG": 22, "fibreG": 7,
  "diet": ["halal","gluten_free","pescatarian","dairy_free"],
  "allergens": ["fish"], "tags": ["high_protein"], "tier": "free",
  "ingredients": [ { "name": "salmon fillet", "qty": 130, "unit": "g" } ],
  "steps": [ "..." ], "image": "salmon-quinoa.webp", "imageCredit": "..." }
```
- Nutrition per recipe calculated from USDA FoodData Central and reviewed by a nutrition professional before launch.
- Images: own photography or licensed stock; credits recorded.

---

## 14. Privacy, security and compliance

### 14.1 Before production (Android)
- [ ] Privacy policy (web page): health data, AI processing by Google Cloud, retention, deletion, contact.
- [ ] Terms of use: "not medical advice", 18+.
- [ ] Google Play **Health apps declaration** (Nutrition and weight management) and **Data safety** form.
- [ ] **Account deletion** in-app (I4) and via a public web page; `deleteAccount` removes Firestore data, Storage files, Auth user and RevenueCat customer.
- [ ] GDPR/UK GDPR: health data is special-category → explicit consent at B6/B12 (`consents.healthData`); data export (`exportData` → JSON file via share sheet).
- [ ] Content rating questionnaire; target audience 18+.

### 14.2 Security
- App Check enforced on Functions, Firestore and Storage.
- No secrets in the app bundle (Vertex AI, USDA and RevenueCat secret keys only in Functions secrets). Only public config (Firebase config files, RevenueCat public SDK key) ships in the app.
- Production JS bundle minified with Hermes bytecode; source maps uploaded to Crashlytics, not shipped.
- EAS Update channels signed; updates never change permissions, pricing or native behaviour.

### 14.3 Data minimisation
- Food photos deleted right after analysis (§8.3).
- Analytics never include weight, health flags, food text or photos.
- Crashlytics user ID = hashed uid; no PII in custom keys.

### 14.4 Safety content
- Health-notes disclaimer (B6); "not medical advice" on Profile and paywall footer.
- Eating-disorder safeguards: calorie floors, healthy-range goals, no "perfect body" visuals, no streak shaming, no leaderboards. If a user repeatedly tries targets below the healthy range or logs < 800 kcal/day for 3+ days, show a supportive card with professional support links (per-country content in Remote Config).

---

## 15. Analytics

### 15.1 Events
| Event | Key params |
|---|---|
| `onboarding_step_view` | `step_id` (B1…B18) |
| `onboarding_complete` | `goal_type`, `diet_style` |
| `unsafe_goal_shown` / `unsafe_goal_resolved` | `choice` |
| `future_body_viewed` | `context` |
| `paywall_view` | `trigger` |
| `trial_start` / `purchase` / `restore` | `product_id` |
| `meal_suggestion_done` | `slot`, `score_band` |
| `meal_changed` | `slot`, `tier` |
| `log_text` / `log_photo` / `log_menu_pick` | `slot`, `items_count`, `latency_ms` |
| `ai_unreadable` | `type` |
| `quota_hit` | `type` |
| `menu_scan` | `top_picks_count` |
| `water_add` | `amount_ml` |
| `weigh_in` | — |
| `vision_scrub` | `stop` |
| `two_futures_view` | — |
| `share_card` | `style`, `destination` |
| `streak_milestone` | `days` |
| `notification_open` | `channel` |

### 15.2 KPIs
Logging days per week, D1/D7/D30 retention, onboarding completion, trial start rate after B14, trial → paid, menu scans per active user, photo quota hits (Free), AI unreadable rate, AI latency, AI cost per active user, 3D fallback rate.

---

## 16. Testing

### 16.1 Domain test vectors (`packages/domain`, Vitest — must pass exactly)
**Sample user Sam:** male, 32, 175 cm, 84 kg, activity `light`, goal lose to 72 kg, start 2027-01-04.
| Calculation | Expected |
|---|---|
| BMI | 27.4 (Overweight) |
| Healthy range | 57–76 kg |
| BMR | 1,778.75 |
| TDEE (× 1.375) | 2,445.8 → display 2,450 |
| maxSafePace | 0.84 kg/week |
| Default pace | 0.5 kg/week → daily delta 550 |
| dailyKcal | 1,895.8 → 1,900 |
| goalDate | 24 weeks → 2027-06-21 |
| Unsafe: 72 kg by 2027-02-15 | 2.0 kg/week → UNSAFE |
| Water | 33 × 84 = 2,772 → 2,750 ml → 11 glasses* |
| Macros (balanced, 1,900) | P 119 g · C 214 g · F 63 g · fibre 27 g |

*Designs show 8 glasses — see §19 decision 1.

Also test: kcal floor for a small female user (52 kg, 158 cm, 45 y, sedentary → floor 1,200 applies); BMI < 18.5 disables lose; pregnancy flag forces maintain; streak across midnight and time-zone changes; meal budget redistribution; next-meal ordering; projection fallback with < 3 weigh-ins; menu ranking never puts an allergen dish in top picks.

### 16.2 Other tests
| Layer | Tool | Scope |
|---|---|---|
| Domain | Vitest | 100% of `packages/domain` |
| Components & hooks | Jest + React Native Testing Library | every feature view state (loading, content, empty, error, offline, locked) |
| End-to-end | Maestro (runs on Android emulator in CI; iOS later) | onboarding happy path, unsafe goal, log text, log photo, menu scan, paywall (Play test track), account deletion |
| Visual regression | Maestro screenshots compared per release, light/dark, font scale 1.0 and 2.0 | all screens |
| Backend | Firebase Emulator Suite + Vitest | quotas, schema validation, no quota on failure, webhook, security rules |
| AI quality | Eval script in `/functions/eval` | see below |

**AI evaluation set** (run before any model or prompt change): 100 plate photos, 40 menu photos (varied cuisines and lighting), 100 text descriptions with known nutrition. Targets: median absolute kcal error ≤ 20 % on plates; true value inside the returned range ≥ 70 % of the time; dish extraction recall ≥ 90 % on clear menus; zero allergen dishes in top picks.

---

## 17. Release process (Android v1.0)

1. **EAS Build** `production` profile → Android App Bundle; app signing managed by Play App Signing.
2. **EAS Submit** to the internal testing track; team QA checklist.
3. **Closed testing:** if the Play developer account is a *personal* account, Google currently requires a closed test with a minimum number of testers for a continuous period before production access — check the current rule in Play Console and plan 2–3 weeks. An *organisation* account avoids this.
4. Store listing: screenshots from the Stitch designs, short video (Vision slider + menu scan), privacy policy URL, Health apps declaration, Data safety.
5. **Staged rollout:** 10 % → 50 % → 100 % over a week; watch Crashlytics crash-free rate (≥ 99.5 %) and AI error rate.
6. JS-only hotfixes via **EAS Update** to the production channel; native changes require a new store build. Force-update screen when `min_supported_app_version` rises.

---

## 18. Build milestones

| # | Milestone | Scope | Done when |
|---|---|---|---|
| M0 | Foundations | Monorepo, Expo app with dev builds, EAS profiles, CI, Firebase dev/prod, `packages/ui` tokens + components + gallery, Remote Config | Gallery renders all components light/dark on a device; CI green |
| M1 | Domain core | `packages/domain`: §7 calculators, streak, next-meal engine, projection engine, gating, menu ranking, Zod schemas | All §16.1 vectors pass |
| M2 | Onboarding | A1–B18 (paywall UI stubbed), auth, profile/plan write | New user completes onboarding in < 3 min; plan matches vectors |
| M3 | Today + water + weigh-in | C1–C4, D6–D8, local reminders | Full day works offline; streak correct across days |
| M4 | AI logging | `analyzeText`, `analyzePhoto`, D1–D5, J2, quotas | Eval targets met; quotas enforced server-side; failures don't consume quota |
| M5 | Menu scan | `scanMenu`, E1–E3 | Allergen rule holds on eval set; results < 8 s p90 |
| M6 | Vision | Avatar assets, `Avatar3D`, B13–B14, F1–F5, weekly job | ≥ 30 fps (target 60) on mid-range test device; fallback works; projection matches tests |
| M7 | Billing | RevenueCat, B15, C5/C6, gating, webhook, I3 | Purchase, trial, restore, expiry reflected in UI and server quotas |
| M8 | Recipes, progress, sharing | G1–G2, H1–H4 | Share images render correctly; weight hidden by default |
| M9 | Profile, privacy, compliance | I1–I4, deletion, export, consents, analytics | Deletion removes all data; Data safety answers match the app |
| M10 | Hardening + release | Accessibility pass, performance, visual regression, closed testing, store listing | §17 complete |

---

## 19. Open decisions

| # | Decision | Default until decided |
|---|---|---|
| 1 | Water target: weight-based formula vs fixed 8 glasses | Weight-based (§7.5); update design copy |
| 2 | Regional pricing per country | US price + store-suggested local prices |
| 3 | Play developer account type | Organisation (avoids closed-test wait; shows company name) |
| 4 | Data region | `europe-west1` |
| 5 | 3D avatar production | Commissioned artist using a licensed parametric base |
| 6 | 3D renderer if R3F performance is insufficient | Switch to `react-native-filament` behind `Avatar3D` |
| 7 | Recipe nutrition review | Freelance registered dietitian before launch |
| 8 | Sample-user activity in designs | Change Stitch screen B4 to "Lightly active" so 2,450 kcal maintenance matches |
| 9 | Support resources per country (§14.4) | Generic "talk to your doctor" until localised |

---

## 20. iOS readiness (for the later iOS release)

### 20.1 Rules during the Android build
- Only use libraries that support **both** Android and iOS (all libraries in §3.1 do).
- No custom Android-native modules. If one becomes unavoidable, write it as an Expo Module with an iOS counterpart planned and recorded as an ADR in `/docs`.
- Platform-specific files (`*.android.tsx` / `*.ios.tsx`) only for: store links, permission wording, notification channel setup.
- Keep all business logic in `packages/domain` and all styling in `packages/ui`.
- Test layouts with safe-area insets so notches and the iOS home indicator work later.

### 20.2 Work required when iOS starts
| Item | Notes |
|---|---|
| Apple Developer account + App Store Connect app | Same bundle naming scheme as Android |
| **Sign in with Apple** | Required by App Store rules when offering Google sign-in; add to Firebase Auth and B17 |
| App Store subscriptions | Same product IDs in App Store Connect; attach to the same RevenueCat entitlement and offering |
| App Check | Enable App Attest provider |
| Push | APNs key uploaded to Firebase; same FCM code path |
| Permissions copy | Camera, photo library and notification usage descriptions in `app.config.ts` |
| Privacy | App Store privacy "nutrition labels", privacy manifest for included SDKs, App Review notes about health guidance and AI estimates |
| Testing | Run the Maestro suite on iOS simulators; device test 3D performance |
| Release | EAS Build (iOS) → EAS Submit → TestFlight → App Store review |
| Later | Apple Health integration (paired with Health Connect on Android) |
