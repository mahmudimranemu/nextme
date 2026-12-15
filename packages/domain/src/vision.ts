import { addDays, diffDays } from './dates.js';

// M6 Vision helpers: timeline interpolation, two-futures dates, weekly
// pace update (F3-F5). All motivational projection, never prediction.

export interface TimelineStop {
  label: string;
  date: string;
  weightKg: number;
}

export function buildTimeline(input: {
  today: string;
  currentWeightKg: number;
  targetWeightKg: number;
  paceKgPerWeek: number;
  goalDate: string | null;
}): TimelineStop[] {
  const pace = Math.max(0, input.paceKgPerWeek);
  const at = (weeks: number) =>
    Math.round(Math.max(input.targetWeightKg, input.currentWeightKg - pace * weeks) * 10) / 10;
  return [
    { label: 'Now', date: input.today, weightKg: Math.round(input.currentWeightKg * 10) / 10 },
    { label: 'Month 1', date: addDays(input.today, 28), weightKg: at(4) },
    { label: 'Month 3', date: addDays(input.today, 91), weightKg: at(13) },
    {
      label: 'Goal',
      date: input.goalDate ?? input.today,
      weightKg: Math.round(input.targetWeightKg * 10) / 10,
    },
  ];
}

/** Interpolated weight at a 0..1 scrub position across stops. */
export function weightAtScrub(stops: TimelineStop[], position: number): number {
  if (stops.length === 0) return 0;
  const clamped = Math.min(1, Math.max(0, position));
  const scaled = clamped * (stops.length - 1);
  const index = Math.floor(scaled);
  const frac = scaled - index;
  const from = stops[index]!;
  const to = stops[Math.min(stops.length - 1, index + 1)]!;
  return Math.round((from.weightKg + (to.weightKg - from.weightKg) * frac) * 10) / 10;
}

export function twoFuturesDates(input: {
  today: string;
  currentWeightKg: number;
  targetWeightKg: number;
  planPaceKgPerWeek: number;
  recentPaceKgPerWeek: number | null;
}): {
  planDate: string | null;
  recentDate: string | null;
  differenceWeeks: number | null;
} {
  const kgLeft = input.currentWeightKg - input.targetWeightKg;
  const dateFor = (pace: number | null) =>
    pace != null && pace > 0.05 && kgLeft > 0
      ? addDays(input.today, Math.ceil((kgLeft / pace) * 7))
      : kgLeft <= 0
        ? input.today
        : null;
  const planDate = dateFor(input.planPaceKgPerWeek);
  const recentDate = dateFor(input.recentPaceKgPerWeek);
  return {
    planDate,
    recentDate,
    differenceWeeks:
      planDate && recentDate
        ? Math.round((diffDays(planDate, recentDate) / 7) * 10) / 10
        : null,
  };
}

export interface PaceUpdate {
  kind: 'positive' | 'gentle' | 'steady';
  daysShifted: number; // negative = sooner
  headline: string;
}

export function paceUpdate(
  previousGoalDate: string | null,
  currentGoalDate: string | null,
): PaceUpdate {
  if (!previousGoalDate || !currentGoalDate) {
    return { kind: 'steady', daysShifted: 0, headline: 'Your timeline is holding steady' };
  }
  const days = diffDays(previousGoalDate, currentGoalDate);
  if (days <= -1) {
    return { kind: 'positive', daysShifted: days, headline: 'Your goal date moved closer' };
  }
  if (days >= 1) {
    return { kind: 'gentle', daysShifted: days, headline: 'Your goal date shifted a little' };
  }
  return { kind: 'steady', daysShifted: 0, headline: 'Your timeline is holding steady' };
}
