# NextMe

**Meet the next you.** A visual, motivational diet app: see your future
body, know what to eat next, log it in one tap.

- **Status:** **M0–M10 done** (onboarding A1–B18; Today/water/weigh-in/
  reminders C1–C6, D6–D8, I2, J3, offline-first; AI text/photo logging
  D1–D5 + J2 and menu scan E1–E3 via Edge Functions, needs `GROQ_API_KEY` secret to go live — see docs/AI-SETUP.md).
  All milestones M0–M10 built (spec §18); launch blockers remain. Blockers needing
  Imran: [`docs/OPEN-DECISIONS.md`](docs/OPEN-DECISIONS.md).
- **Spec:** [`docs/NextMe-Developer-Spec.md`](docs/NextMe-Developer-Spec.md)
  is the source of truth. Designs: Stitch project "NextMe Fitness App UI".
- **Platform:** React Native + Expo (TypeScript). Android v1.0, iOS-ready code.
- **Backend:** **Supabase Free** (decided 15 Dec 2026) — Postgres, Auth,
  Storage, Edge Functions. Not Firebase. Push/crash reporting (FCM /
  Crashlytics) may be added later as optional free services; nothing is
  wired to them yet.

## What's in here

```
apps/mobile        Expo app (Expo Router tabs: Today/Recipes/Vision/Progress/Profile)
packages/domain    Pure TypeScript brain: health formulas, next-meal engine,
                   projection, menu ranking, gating, schemas + tests
packages/ui        Design tokens (Evergreen/Coral/Lime) + shared components
packages/config    Shared TypeScript/ESLint config
supabase/          Database migration (tables + security rules), Edge Function stubs
functions/         Pointer to supabase/functions (kept from spec layout)
assets-src/        Source assets + licence record
docs/              Developer spec
```

## Run it on your Windows desktop

You need: **Node.js LTS** (nodejs.org), **Git**, and the **Expo Go** app on
your Android phone (for a first look — note: later milestones with native
modules will need a development build instead of Expo Go).

```powershell
# 1. Get the code (once the GitHub repo exists; for now copy this folder)
git clone <repo-url> nextme-app
cd nextme-app

# 2. Install pnpm (the package manager this project uses), once:
npm install -g pnpm

# 3. Install everything
pnpm install

# 4. Check the brain works (35 tests, should all pass)
pnpm --filter @nextme/domain test

# 5. Start the app, then scan the QR code with Expo Go on your phone
pnpm dev
```

Useful commands:

```powershell
pnpm test         # run tests in all packages
pnpm typecheck    # check TypeScript in all packages
pnpm lint         # lint
```

## Set up your free Supabase project (do this once)

Onboarding answers work without Supabase, but creating an account and
saving the plan (end of onboarding) needs it.

1. Go to **supabase.com** → sign up (free) → **New project**.
2. Name it **`nextme-dev`**, choose a strong database password (save it in
   your password manager — you won't need it day to day), pick the region
   closest to your users (spec suggests `europe-west1`-equivalent; choose
   the nearest EU region if unsure).
3. Wait ~2 minutes for it to create.
4. In the dashboard: **Project Settings → API**. Copy two values:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon public** key (a long token)
5. In this repo, copy `apps/mobile/.env.example` to `apps/mobile/.env` and
   paste those two values in. Restart `pnpm dev`.
6. Create the database tables: dashboard → **SQL Editor** → paste the
   contents of `supabase/migrations/20261215000000_initial_schema.sql` →
   **Run**. (Later we'll use the Supabase CLI so this is one command.)

### ⚠️ Two things to know about Supabase Free

- **It pauses after ~1 week of inactivity.** If the app suddenly can't
  connect, open the Supabase dashboard and click **Restore**. Fine during
  development; before launch we decide on the paid tier or a keep-alive.
- **500 MB database limit** on free. Plenty for development and early
  users; food photos are deleted right after analysis, so storage stays small.

### 🔐 Never put the service-role key in the app

The dashboard also shows a **`service_role`** key. That key bypasses ALL
security rules. It belongs only in server-side Edge Functions (we'll set it
as a Supabase secret later) — **never** in `.env`, never in the app, never
in Git. The **anon** key is the only one that goes in the app, and it's safe
because every table has Row-Level Security (users can only see their own data).

## Accounts you'll need later (not yet)

| Account                            | When           | Why                                                                         |
| ---------------------------------- | -------------- | --------------------------------------------------------------------------- |
| Supabase (free)                    | Now            | Backend                                                                     |
| Expo / EAS (free)                  | M0–M2          | Builds for Android                                                          |
| RevenueCat (free tier)             | M7             | Subscriptions without building billing                                      |
| Google Play Console ($25 one-time) | Before release | Publishing; organisation account avoids the closed-test wait (spec §17/§19) |
| GitHub                             | Now            | So code can move between your desktop and your agents                       |

## Decisions still open (spec §19)

Water target formula vs fixed 8 glasses · regional pricing · Play account
type · data region · 3D avatar production · recipe nutrition review ·
Android package name (currently placeholder `com.nextme.app` — **cannot
change after first Play upload**, confirm before release).

## How we build

Milestone by milestone (M0→M10, spec §18). Each milestone ends with its
acceptance criteria passing and you approving on your phone before the next
one starts. Domain logic lives once in `packages/domain`, is tested there,
and is shared by the app and the Edge Functions.
