-- Shapeward initial schema (M0 scaffold).
-- Translates spec §6 (Firestore model) to Postgres tables.
-- Backend decision: Supabase Free (Imran, 15 Dec 2026).
-- Every user table has Row-Level Security: users can only touch their own rows.
-- quota/entitlements are server-only writes (Edge Functions use service role).

create extension if not exists pgcrypto;

-- ---------- profiles (spec §6 users/{uid}) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  time_zone text not null default 'UTC',
  units jsonb not null default '{"weight":"kg","height":"cm","water":"ml"}'::jsonb,
  profile jsonb not null default '{}'::jsonb,       -- birthYear, sexForCalc, heightCm, ...
  plan jsonb,                                       -- computed by @shapeward/domain (§7)
  avatar jsonb,
  streak jsonb not null default '{"current":0,"best":0,"lastLoggedDate":null}'::jsonb,
  consents jsonb not null default '{}'::jsonb,
  notification_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- daily totals (users/{uid}/days/{date}) ----------
create table public.days (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  kcal_eaten int not null default 0 check (kcal_eaten between 0 and 10000),
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  fibre_g numeric not null default 0,
  water_ml int not null default 0 check (water_ml between 0 and 10000),
  complete boolean not null default false,
  over_by int not null default 0,
  primary key (user_id, date)
);

-- ---------- food logs ----------
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  slot text not null check (slot in ('breakfast','lunch','snack','dinner','evening_snack')),
  source text not null check (source in ('suggested','text','photo','menu','recipe','recent','favourite')),
  items jsonb not null,                             -- [{name, portion, kcalLow, kcalHigh, kcal, ...}]
  total_kcal int not null check (total_kcal between 0 and 5000),
  recipe_id text,
  created_at timestamptz not null default now()
);
create index food_logs_user_date_idx on public.food_logs (user_id, date);

-- ---------- weigh-ins / favourites / projection ----------
create table public.weigh_ins (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  weight_kg numeric not null check (weight_kg between 25 and 350),
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type text not null check (item_type in ('food','meal','recipe')),
  item_id text not null,
  payload jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);

create table public.projection_current (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- server-only: quota + entitlements ----------
create table public.quota (
  user_id uuid primary key references auth.users (id) on delete cascade,
  photo jsonb not null default '{"date":null,"used":0}'::jsonb,
  menu jsonb not null default '{"isoWeek":null,"used":0}'::jsonb
);

create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  premium boolean not null default false,
  product_id text,
  store text check (store in ('play','app_store')),
  expires_at timestamptz,
  in_trial boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- global recipe catalogue (read-only to clients) ----------
create table public.recipes (
  id text primary key,
  title text not null,
  payload jsonb not null,                           -- full §13 recipe schema
  tier text not null default 'free' check (tier in ('free','premium')),
  catalogue_version int not null default 1,
  updated_at timestamptz not null default now()
);

-- ---------- Row-Level Security ----------
alter table public.profiles enable row level security;
alter table public.days enable row level security;
alter table public.food_logs enable row level security;
alter table public.weigh_ins enable row level security;
alter table public.favourites enable row level security;
alter table public.projection_current enable row level security;
alter table public.quota enable row level security;
alter table public.entitlements enable row level security;
alter table public.recipes enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own days" on public.days
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own food logs" on public.food_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own weigh ins" on public.weigh_ins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own favourites" on public.favourites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "read own projection" on public.projection_current
  for select using (auth.uid() = user_id);
-- quota: no client access at all (server-only via service role).
-- entitlements: owner can read, only server writes.
create policy "read own entitlement" on public.entitlements
  for select using (auth.uid() = user_id);
create policy "recipes are public read" on public.recipes
  for select using (true);
