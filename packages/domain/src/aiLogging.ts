import { addDays, parseDate } from './dates.js';
import type { FoodLogItem, Portion } from './today.js';
import { PORTION_MULTIPLIERS } from './today.js';

// M4/M5 AI logging contracts (spec §8). Pure validation/quota logic shared
// by the app; Edge Functions mirror these rules server-side.

export type AiErrorCode =
  | 'AI_NOT_CONFIGURED'
  | 'AI_UNREADABLE'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'NEEDS_INTERNET'
  | 'UNKNOWN';

export interface AiAnalysisResult {
  items: FoodLogItem[];
  /** Editable assumptions, e.g. milk type (D2). */
  editableAssumptions?: { item: number; label: string; options: string[] }[];
  quota?: { used: number; limit: number | null };
}

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));

/**
 * Validate/normalise untrusted AI items: ranges always present and ordered,
 * kcal inside its range, sane caps. Returns null when nothing usable —
 * caller shows J2 and quota is NOT consumed.
 */
export function normalizeAiItems(raw: unknown): FoodLogItem[] | null {
  if (!Array.isArray(raw)) return null;
  const items: FoodLogItem[] = [];
  for (const entry of raw.slice(0, 12)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === 'string' ? e.name.trim().slice(0, 80) : '';
    if (!name) continue;
    let kcalLow = clamp(Number(e.kcalLow), 0, 5000);
    let kcalHigh = clamp(Number(e.kcalHigh), 0, 5000);
    let kcal = clamp(Number(e.kcal), 0, 5000);
    if (kcalLow === 0 && kcalHigh === 0 && kcal > 0) {
      kcalLow = Math.round(kcal * 0.9);
      kcalHigh = Math.round(kcal * 1.1);
    }
    if (kcalHigh < kcalLow) [kcalLow, kcalHigh] = [kcalHigh, kcalLow];
    if (kcal === 0) kcal = Math.round((kcalLow + kcalHigh) / 2);
    kcal = clamp(kcal, kcalLow, kcalHigh);
    const portion: Portion =
      e.portion === 'S' || e.portion === 'L' ? e.portion : 'M';
    items.push({
      name,
      portion,
      grams: e.grams != null ? clamp(Number(e.grams), 1, 3000) : undefined,
      kcalLow: Math.round(kcalLow),
      kcalHigh: Math.round(kcalHigh),
      kcal: Math.round(kcal),
      proteinG: Math.round(clamp(Number(e.proteinG), 0, 500) * 10) / 10,
      carbsG: Math.round(clamp(Number(e.carbsG), 0, 800) * 10) / 10,
      fatG: Math.round(clamp(Number(e.fatG), 0, 500) * 10) / 10,
      fibreG: Math.round(clamp(Number(e.fibreG), 0, 200) * 10) / 10,
      confidence:
        e.confidence === 'high' || e.confidence === 'low' ? e.confidence : 'medium',
    });
  }
  return items.length > 0 ? items : null;
}

export function aiTotals(items: FoodLogItem[]): {
  kcalLow: number;
  kcalHigh: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
} {
  const sum = (pick: (i: FoodLogItem) => number) =>
    Math.round(items.reduce((a, i) => a + pick(i), 0));
  return {
    kcalLow: sum((i) => i.kcalLow),
    kcalHigh: sum((i) => i.kcalHigh),
    kcal: sum((i) => i.kcal),
    proteinG: sum((i) => i.proteinG),
    carbsG: sum((i) => i.carbsG),
    fatG: sum((i) => i.fatG),
    fibreG: sum((i) => i.fibreG),
  };
}

export function scaleAiItem(item: FoodLogItem, portion: Portion): FoodLogItem {
  if (item.portion === portion) return item;
  const ratio = PORTION_MULTIPLIERS[portion] / PORTION_MULTIPLIERS[item.portion];
  const r1 = (n: number) => Math.round(n * ratio * 10) / 10;
  return {
    ...item,
    portion,
    grams: item.grams != null ? Math.round(item.grams * ratio) : undefined,
    kcalLow: Math.round(item.kcalLow * ratio),
    kcalHigh: Math.round(item.kcalHigh * ratio),
    kcal: Math.round(item.kcal * ratio),
    proteinG: r1(item.proteinG),
    carbsG: r1(item.carbsG),
    fatG: r1(item.fatG),
    fibreG: r1(item.fibreG),
  };
}

// ---------- quotas (§8.2, §10.3) ----------
export const FREE_PHOTO_PER_DAY = 3;
export const FREE_MENU_PER_WEEK = 1;

export function photoQuota(usedToday: number, premium: boolean): {
  allowed: boolean;
  left: number | null;
  limit: number | null;
} {
  if (premium) return { allowed: true, left: null, limit: null };
  const left = Math.max(0, FREE_PHOTO_PER_DAY - usedToday);
  return { allowed: left > 0, left, limit: FREE_PHOTO_PER_DAY };
}

export function menuQuota(usedThisWeek: number, premium: boolean): {
  allowed: boolean;
  left: number | null;
  limit: number | null;
} {
  if (premium) return { allowed: true, left: null, limit: null };
  const left = Math.max(0, FREE_MENU_PER_WEEK - usedThisWeek);
  return { allowed: left > 0, left, limit: FREE_MENU_PER_WEEK };
}

/** ISO week key yyyy-Www for a yyyy-MM-dd date (menu quota resets Monday). */
export function isoWeekKey(date: string): string {
  const d = parseDate(date);
  const day = (d.getUTCDay() + 6) % 7; // Mon=0
  const thursday = new Date(d);
  thursday.setUTCDate(d.getUTCDate() - day + 3);
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const week = Math.ceil(((thursday.getTime() - jan1) / 86_400_000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function nextMonday(date: string): string {
  const day = (parseDate(date).getUTCDay() + 6) % 7;
  return addDays(date, 7 - day);
}
