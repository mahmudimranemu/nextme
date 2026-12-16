import { diffDays } from './dates.js';
import { waterPacing, type StreakState } from './health/health.js';
import type { MealSlot, Plan } from './types.js';

// M3 Today: pure day-state, totals, streak-from-dates, reminder planning and
// offline-queue logic. Screens render this; formulas stay in health (§7).

export type Portion = 'S' | 'M' | 'L';
export const PORTION_MULTIPLIERS: Record<Portion, number> = { S: 0.7, M: 1, L: 1.4 };

export interface FoodLogItem {
  name: string;
  portion: Portion;
  grams?: number;
  kcalLow: number;
  kcalHigh: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  confidence: 'high' | 'medium' | 'low';
}

export interface FoodLogEntry {
  id: string;
  date: string; // yyyy-MM-dd user local
  slot: MealSlot;
  source: 'suggested' | 'text' | 'photo' | 'menu' | 'recipe' | 'recent' | 'favourite';
  items: FoodLogItem[];
  totalKcal: number;
  recipeId?: string;
  createdAt: string; // ISO timestamp
}

export interface DayTotals {
  kcalEaten: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  waterMl: number;
  kcalLeft: number;
  overBy: number;
  proteinLeftG: number;
  carbsLeftG: number;
  fatLeftG: number;
  fibreLeftG: number;
  glassesDrunk: number;
  glassesLeft: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeDayTotals(
  logs: FoodLogEntry[],
  waterMl: number,
  plan: Plan,
): DayTotals {
  const sum = (pick: (i: FoodLogItem) => number) =>
    logs.reduce((acc, log) => acc + log.items.reduce((a, i) => a + pick(i), 0), 0);
  const kcalEaten = Math.round(logs.reduce((a, l) => a + l.totalKcal, 0));
  const proteinG = round1(sum((i) => i.proteinG));
  const carbsG = round1(sum((i) => i.carbsG));
  const fatG = round1(sum((i) => i.fatG));
  const fibreG = round1(sum((i) => i.fibreG));
  return {
    kcalEaten,
    proteinG,
    carbsG,
    fatG,
    fibreG,
    waterMl,
    kcalLeft: Math.max(0, plan.dailyKcal - kcalEaten),
    overBy: Math.max(0, kcalEaten - plan.dailyKcal),
    proteinLeftG: Math.max(0, Math.round(plan.macros.proteinG - proteinG)),
    carbsLeftG: Math.max(0, Math.round(plan.macros.carbsG - carbsG)),
    fatLeftG: Math.max(0, Math.round(plan.macros.fatG - fatG)),
    fibreLeftG: Math.max(0, Math.round(plan.macros.fibreG - fibreG)),
    glassesDrunk: Math.floor(waterMl / 250),
    glassesLeft: Math.max(0, Math.ceil((plan.waterMl - waterMl) / 250)),
  };
}

/** Rescale every item of an entry to a new portion (S 0.7 / M 1.0 / L 1.4). */
export function scaleEntryPortion(entry: FoodLogEntry, portion: Portion): FoodLogEntry {
  const current = entry.items[0]?.portion ?? 'M';
  if (current === portion) return entry;
  const ratio = PORTION_MULTIPLIERS[portion] / PORTION_MULTIPLIERS[current];
  const items = entry.items.map((i) => ({
    ...i,
    portion,
    grams: i.grams != null ? Math.round(i.grams * ratio) : undefined,
    kcalLow: Math.round(i.kcalLow * ratio),
    kcalHigh: Math.round(i.kcalHigh * ratio),
    kcal: Math.round(i.kcal * ratio),
    proteinG: round1(i.proteinG * ratio),
    carbsG: round1(i.carbsG * ratio),
    fatG: round1(i.fatG * ratio),
    fibreG: round1(i.fibreG * ratio),
  }));
  return { ...entry, items, totalKcal: items.reduce((a, i) => a + i.kcal, 0) };
}

// ---------- day state (C1–C4) ----------
export type DayState = 'day1' | 'main' | 'complete' | 'over';

export function deriveDayState(input: {
  date: string;
  planStartDate: string;
  enabledSlots: MealSlot[];
  loggedSlots: MealSlot[];
  totals: Pick<DayTotals, 'kcalEaten' | 'overBy'>;
  waterMl: number;
  nowMinutes: number;
  lastSlotMinutes: number;
}): DayState {
  const logged = new Set(input.loggedSlots);
  const allLogged =
    input.enabledSlots.length > 0 && input.enabledSlots.every((s) => logged.has(s));
  const evening = input.nowMinutes >= input.lastSlotMinutes;
  if (input.totals.overBy > 0 && (allLogged || evening)) return 'over';
  if (allLogged) return 'complete';
  if (
    input.date === input.planStartDate &&
    input.loggedSlots.length === 0 &&
    input.waterMl === 0 &&
    input.totals.kcalEaten === 0
  ) {
    return 'day1';
  }
  return 'main';
}

// ---------- streak from logged dates (§7.7) ----------
/**
 * Current streak = run of consecutive logged days ending today or yesterday
 * (yesterday keeps the streak alive until today is logged). Best = longest
 * run ever in the supplied dates. Dates are yyyy-MM-dd user-local strings,
 * so midnight/time-zone handling is the caller's localDateString.
 */
export function streakFromLogDates(dates: string[], today: string): StreakState {
  const unique = [...new Set(dates)].sort();
  if (unique.length === 0) return { current: 0, best: 0, lastLoggedDate: null };
  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    run = diffDays(unique[i - 1] as string, unique[i] as string) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const last = unique[unique.length - 1] as string;
  const gap = diffDays(last, today);
  let current = 0;
  if (gap === 0 || gap === 1) {
    current = 1;
    for (let i = unique.length - 1; i > 0; i--) {
      if (diffDays(unique[i - 1] as string, unique[i] as string) === 1) current += 1;
      else break;
    }
  }
  return { current, best: Math.max(best, current), lastLoggedDate: last };
}

// ---------- reminders (§11.2) ----------
export interface ReminderPrefs {
  meals: boolean;
  water: boolean;
  weighIn: boolean;
  streak: boolean;
  /** Per-slot meal toggles (I2); missing = on. */
  mealSlots?: Partial<Record<MealSlot, boolean>>;
  /** 0=Sunday … 6=Saturday. Default Mon+Thu (I2 design). */
  weighInDays?: number[];
  weighInTime?: string; // HH:MM
  streakTime?: string; // HH:MM
}

export const DEFAULT_REMINDER_PREFS: Required<Omit<ReminderPrefs, 'mealSlots'>> & {
  mealSlots: Partial<Record<MealSlot, boolean>>;
} = {
  meals: true,
  water: true,
  weighIn: true,
  streak: true,
  mealSlots: {},
  weighInDays: [1, 4],
  weighInTime: '07:15',
  streakTime: '21:00',
};

export function normalizeReminderPrefs(
  raw: Record<string, unknown> | null | undefined,
): typeof DEFAULT_REMINDER_PREFS {
  const r = (raw ?? {}) as Partial<ReminderPrefs>;
  return {
    meals: r.meals ?? true,
    water: r.water ?? true,
    weighIn: r.weighIn ?? true,
    streak: r.streak ?? true,
    mealSlots: r.mealSlots ?? {},
    weighInDays:
      Array.isArray(r.weighInDays) && r.weighInDays.length > 0
        ? r.weighInDays
        : DEFAULT_REMINDER_PREFS.weighInDays,
    weighInTime: r.weighInTime ?? DEFAULT_REMINDER_PREFS.weighInTime,
    streakTime: r.streakTime ?? DEFAULT_REMINDER_PREFS.streakTime,
  };
}

export type ReminderChannel = 'meals' | 'water' | 'weighin' | 'streak';

export interface PlannedReminder {
  id: string;
  channel: ReminderChannel;
  title: string;
  body: string;
  /** Days from today (0 = today) in user-local time. */
  dayOffset: number;
  hour: number;
  minute: number;
}

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Afternoon snack',
  dinner: 'Dinner',
  evening_snack: 'Evening snack',
};

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Quiet hours: never schedule between sleep and wake (§11.2). */
export function inQuietHours(minutes: number, wake: string, sleep: string): boolean {
  const w = toMin(wake);
  const s = toMin(sleep);
  if (s > w) return minutes >= s || minutes < w;
  return minutes >= s && minutes < w;
}

/**
 * Pure reminder plan for the next `horizonDays`. Meal reminders skip slots
 * already logged today; water nudges only when pacing says behind at the
 * checkpoint; streak reminder only when nothing is logged today; weigh-in
 * on chosen weekdays. The app turns these into expo-notifications triggers
 * and re-plans on open/log/settings change (single rescheduleAll).
 */
export function computeReminderPlan(input: {
  prefs: ReminderPrefs;
  schedule: { slot: MealSlot; time: string; enabled: boolean }[];
  wake: string;
  sleep: string;
  loggedSlotsToday: MealSlot[];
  anythingLoggedToday: boolean;
  waterMlToday: number;
  waterTargetMl: number;
  nowMinutes: number;
  /** Weekday of today, 0=Sunday. */
  todayWeekday: number;
  horizonDays?: number;
}): PlannedReminder[] {
  const prefs = normalizeReminderPrefs(
    input.prefs as unknown as Record<string, unknown>,
  );
  const horizon = input.horizonDays ?? 7;
  const out: PlannedReminder[] = [];
  const push = (r: PlannedReminder) => {
    if (inQuietHours(r.hour * 60 + r.minute, input.wake, input.sleep)) return;
    if (r.dayOffset === 0 && r.hour * 60 + r.minute <= input.nowMinutes) return;
    out.push(r);
  };

  for (let day = 0; day < horizon; day++) {
    if (prefs.meals) {
      for (const meal of input.schedule) {
        if (!meal.enabled) continue;
        if (prefs.mealSlots[meal.slot] === false) continue;
        if (day === 0 && input.loggedSlotsToday.includes(meal.slot)) continue;
        const [h, m] = meal.time.split(':').map(Number);
        push({
          id: `shapeward-meal-${meal.slot}-${day}`,
          channel: 'meals',
          title: `${SLOT_LABELS[meal.slot]} time`,
          body: 'Your next meal suggestion is ready in Shapeward.',
          dayOffset: day,
          hour: h ?? 8,
          minute: m ?? 0,
        });
      }
    }
    if (prefs.weighIn) {
      const weekday = (input.todayWeekday + day) % 7;
      if (prefs.weighInDays.includes(weekday)) {
        const [h, m] = prefs.weighInTime.split(':').map(Number);
        push({
          id: `shapeward-weighin-${day}`,
          channel: 'weighin',
          title: 'Morning weigh-in',
          body: 'Same time, before breakfast, gives the clearest trend.',
          dayOffset: day,
          hour: h ?? 7,
          minute: m ?? 15,
        });
      }
    }
  }

  // Water + streak are today-only: content depends on today's pacing/logs,
  // re-evaluated on every app open and water log (§11.2).
  if (prefs.water) {
    for (const checkpoint of ['11:00', '15:00', '19:00']) {
      const at = toMin(checkpoint);
      if (at <= input.nowMinutes) continue;
      const pacing = waterPacing({
        waterMl: input.waterTargetMl,
        loggedMl: input.waterMlToday,
        wake: input.wake,
        sleep: input.sleep,
        nowMinutes: at,
      });
      if (pacing.onTrack || pacing.glassesLeft === 0) continue;
      const [h, m] = checkpoint.split(':').map(Number);
      push({
        id: `shapeward-water-${checkpoint}`,
        channel: 'water',
        title: 'Water check-in',
        body: `${pacing.glassesLeft} more ${pacing.glassesLeft === 1 ? 'glass' : 'glasses'} before ${formatTime12(addMinutes(input.sleep, -60))} to stay on track.`,
        dayOffset: 0,
        hour: h ?? 11,
        minute: m ?? 0,
      });
    }
  }
  if (prefs.streak && !input.anythingLoggedToday) {
    const [h, m] = prefs.streakTime.split(':').map(Number);
    push({
      id: 'shapeward-streak-0',
      channel: 'streak',
      title: 'Keep your streak going',
      body: 'Log a meal or a glass of water to keep today counting.',
      dayOffset: 0,
      hour: h ?? 21,
      minute: m ?? 0,
    });
  }
  return out.sort(
    (a, b) => a.dayOffset - b.dayOffset || a.hour * 60 + a.minute - (b.hour * 60 + b.minute),
  );
}

export function addMinutes(hhmm: string, delta: number): string {
  const total = ((toMin(hhmm) + delta) % 1440 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = hRaw ?? 0;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(mRaw ?? 0).padStart(2, '0')} ${suffix}`;
}

export function minutesOfDayInZone(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}

export function weekdayOfDate(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

// ---------- offline mutation queue ----------
export type PendingMutation =
  | { key: string; kind: 'upsert_day'; date: string; attempts: number }
  | { key: string; kind: 'upsert_food_log'; entry: FoodLogEntry; attempts: number }
  | { key: string; kind: 'delete_food_log'; id: string; date: string; attempts: number }
  | { key: string; kind: 'upsert_weigh_in'; date: string; weightKg: number; attempts: number }
  | {
      key: string;
      kind: 'update_profile';
      fields: Record<string, unknown>;
      attempts: number;
    }
  | {
      key: string;
      kind: 'upsert_favourite';
      itemType: string;
      itemId: string;
      payload: Record<string, unknown>;
      attempts: number;
    };

export type QueueAction =
  | { type: 'enqueue'; mutation: PendingMutation }
  | { type: 'ack'; key: string }
  | { type: 'fail'; key: string };

/**
 * Queue reducer: enqueue replaces any pending mutation with the same key
 * (latest state wins, e.g. repeated water taps collapse to one day upsert;
 * an upsert after a delete of the same log replaces the delete and vice
 * versa because they share the food-log key). Ack removes; fail keeps the
 * mutation with attempts+1 so nothing is ever lost offline.
 */
export function queueReducer(
  queue: PendingMutation[],
  action: QueueAction,
): PendingMutation[] {
  switch (action.type) {
    case 'enqueue': {
      const rest = queue.filter((m) => m.key !== action.mutation.key);
      return [...rest, action.mutation];
    }
    case 'ack':
      return queue.filter((m) => m.key !== action.key);
    case 'fail':
      return queue.map((m) =>
        m.key === action.key ? { ...m, attempts: m.attempts + 1 } : m,
      );
  }
}

export const mutationKeys = {
  day: (date: string) => `day:${date}`,
  foodLog: (id: string) => `food_log:${id}`,
  weighIn: (date: string) => `weigh_in:${date}`,
  profile: () => 'profile',
  favourite: (itemId: string) => `favourite:${itemId}`,
};
