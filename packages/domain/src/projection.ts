import { KCAL_PER_KG } from './constants.js';
import { addDays, diffDays } from './dates.js';
import { maxSafePaceKgPerWeek } from './health/health.js';

// §9.2 BMI -> morph
export function weightMorph(bmiValue: number): number {
  return Math.min(1, Math.max(0, (bmiValue - 18.5) / (40 - 18.5)));
}

// §9.3 Projection engine
export interface WeighIn {
  date: string; // yyyy-MM-dd
  weightKg: number;
}

export function trendWeight(startWeightKg: number, weighIns: WeighIn[]): number {
  const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
  let trend = startWeightKg;
  for (const w of sorted) trend = trend + 0.25 * (w.weightKg - trend);
  return trend;
}

function trendSeries(startWeightKg: number, weighIns: WeighIn[]): WeighIn[] {
  const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
  let trend = startWeightKg;
  return sorted.map((w) => {
    trend = trend + 0.25 * (w.weightKg - trend);
    return { date: w.date, weightKg: trend };
  });
}

/** kg/week lost (positive = losing). Null if not enough data. */
export function observedPace(startWeightKg: number, weighIns: WeighIn[], today: string): number | null {
  const series = trendSeries(startWeightKg, weighIns).filter(
    (w) => diffDays(w.date, today) <= 21 && diffDays(w.date, today) >= 0,
  );
  if (series.length < 3) return null;
  const first = series[0]!;
  const last = series[series.length - 1]!;
  if (diffDays(first.date, last.date) < 10) return null;
  // Linear regression slope (kg per day), pace = -slope * 7.
  const xs = series.map((w) => diffDays(first.date, w.date));
  const ys = series.map((w) => w.weightKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - meanX) * ((ys[i] ?? meanY) - meanY);
    den += (x - meanX) ** 2;
  });
  if (den === 0) return null;
  return -(num / den) * 7;
}

export interface IntakeDay {
  date: string;
  kcal: number;
  foodLogCount: number;
}

/** kg/week implied by intake. Null if <4 qualifying days in last 7. */
export function intakePace(days: IntakeDay[], tdeeKcal: number, today: string): number | null {
  const qualifying = days.filter(
    (d) => d.foodLogCount >= 2 && diffDays(d.date, today) >= 0 && diffDays(d.date, today) < 7,
  );
  if (qualifying.length < 4) return null;
  const avgKcal = qualifying.reduce((a, d) => a + d.kcal, 0) / qualifying.length;
  return ((tdeeKcal - avgKcal) * 7) / KCAL_PER_KG;
}

export interface Projection {
  trendWeightKg: number;
  observedPaceKgPerWeek: number | null;
  intakePaceKgPerWeek: number | null;
  blendedPaceKgPerWeek: number; // display-clamped
  paused: boolean;
  projectedGoalDate: string | null;
  monthStops: { label: string; date: string; weightKg: number }[];
  twoFutures: {
    planPaceKgPerWeek: number;
    last7DaysPaceKgPerWeek: number | null; // null -> hide button, "Log 4 days..."
  };
}

export function project(input: {
  startWeightKg: number;
  targetWeightKg: number;
  planPaceKgPerWeek: number;
  tdeeKcal: number;
  weighIns: WeighIn[];
  intakeDays: IntakeDay[];
  today: string;
}): Projection {
  const trend = trendWeight(input.startWeightKg, input.weighIns);
  const observed = observedPace(input.startWeightKg, input.weighIns, input.today);
  const intake = intakePace(input.intakeDays, input.tdeeKcal, input.today);
  let blended: number;
  if (observed != null && intake != null) blended = 0.6 * observed + 0.4 * intake;
  else if (observed != null) blended = observed;
  else if (intake != null) blended = intake;
  else blended = input.planPaceKgPerWeek;
  const maxSafe = maxSafePaceKgPerWeek('lose', trend);
  blended = Math.min(maxSafe, Math.max(-0.25, blended));

  const paused = blended <= 0.05;
  const kgLeft = trend - input.targetWeightKg;
  const projectedGoalDate =
    !paused && kgLeft > 0
      ? addDays(input.today, Math.ceil((kgLeft / blended) * 7))
      : kgLeft <= 0
        ? input.today
        : null;

  const stops = [4, 13].map((weeks, i) => ({
    label: i === 0 ? 'Month 1' : 'Month 3',
    date: addDays(input.today, weeks * 7),
    weightKg: Math.round((trend - blended * weeks) * 10) / 10,
  }));

  return {
    trendWeightKg: Math.round(trend * 10) / 10,
    observedPaceKgPerWeek: observed,
    intakePaceKgPerWeek: intake,
    blendedPaceKgPerWeek: blended,
    paused,
    projectedGoalDate,
    monthStops: stops,
    twoFutures: {
      planPaceKgPerWeek: input.planPaceKgPerWeek,
      last7DaysPaceKgPerWeek: intake,
    },
  };
}

/** §9.3 "Why it changed": up to 3 true statements from weekly inputs. */
export function whyItChanged(input: {
  daysLoggedThisWeek: number;
  proteinGoalDays: number;
  avgKcal: number | null;
  targetKcal: number;
  waterGoalDays: number;
  weighInsThisWeek: number;
}): string[] {
  const out: string[] = [];
  if (input.daysLoggedThisWeek >= 5)
    out.push(`You logged ${input.daysLoggedThisWeek} days this week — consistency is working.`);
  if (input.proteinGoalDays >= 4)
    out.push(`You hit your protein goal on ${input.proteinGoalDays} days.`);
  if (input.avgKcal != null && input.avgKcal <= input.targetKcal)
    out.push('Your average calories stayed within target this week.');
  if (input.waterGoalDays >= 5) out.push(`Water goal reached on ${input.waterGoalDays} days.`);
  if (input.weighInsThisWeek >= 2) out.push('Regular weigh-ins are keeping your projection honest.');
  return out.slice(0, 3);
}
