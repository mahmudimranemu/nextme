import { addDays, parseDate } from './dates.js';

// M8 progress logic (H1-H3): milestones, streak calendar, celebrations.

export interface Milestone {
  percent: 25 | 50 | 75 | 100;
  state: 'reached' | 'next' | 'ahead' | 'goal';
  weightKg: number;
}

export function progressPercent(
  startWeightKg: number,
  currentWeightKg: number,
  targetWeightKg: number,
): number {
  const total = startWeightKg - targetWeightKg;
  if (total <= 0) return 100;
  const done = startWeightKg - currentWeightKg;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

export function milestones(
  startWeightKg: number,
  currentWeightKg: number,
  targetWeightKg: number,
): Milestone[] {
  const percent = progressPercent(startWeightKg, currentWeightKg, targetWeightKg);
  const total = startWeightKg - targetWeightKg;
  let nextAssigned = false;
  return ([25, 50, 75, 100] as const).map((p) => {
    const weightKg = Math.round((startWeightKg - (total * p) / 100) * 10) / 10;
    if (percent >= p) return { percent: p, state: 'reached' as const, weightKg };
    if (!nextAssigned) {
      nextAssigned = true;
      return { percent: p, state: p === 100 ? ('goal' as const) : ('next' as const), weightKg };
    }
    return { percent: p, state: p === 100 ? ('goal' as const) : ('ahead' as const), weightKg };
  });
}

export interface CalendarDay {
  date: string;
  dayOfMonth: number;
  logged: boolean;
  isToday: boolean;
  inMonth: boolean;
}

/** Monday-first calendar grid for the month containing `today`. */
export function streakCalendar(
  today: string,
  loggedDates: string[],
): { monthLabel: string; weeks: CalendarDay[][] } {
  const logged = new Set(loggedDates);
  const first = `${today.slice(0, 8)}01`;
  const firstDay = (parseDate(first).getUTCDay() + 6) % 7; // Mon=0
  const gridStart = addDays(first, -firstDay);
  const weeks: CalendarDay[][] = [];
  for (let week = 0; week < 6; week++) {
    const row: CalendarDay[] = [];
    for (let day = 0; day < 7; day++) {
      const date = addDays(gridStart, week * 7 + day);
      row.push({
        date,
        dayOfMonth: Number(date.slice(8, 10)),
        logged: logged.has(date),
        isToday: date === today,
        inMonth: date.slice(0, 7) === today.slice(0, 7),
      });
    }
    weeks.push(row);
    if (row[6]!.date.slice(0, 7) !== today.slice(0, 7) && week >= 3) break;
  }
  const monthLabel = parseDate(today).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { monthLabel, weeks };
}

export type Celebration =
  | { kind: 'milestone'; percent: number }
  | { kind: 'streak'; days: number }
  | null;

/** Which celebration (if any) to show; milestone wins over streak. */
export function celebrationFor(input: {
  percent: number;
  streakDays: number;
  seenMilestones: number[];
  seenStreaks: number[];
}): Celebration {
  for (const p of [100, 75, 50, 25]) {
    if (input.percent >= p && !input.seenMilestones.includes(p)) {
      return { kind: 'milestone', percent: p };
    }
  }
  for (const days of [30, 21, 14, 7]) {
    if (input.streakDays >= days && !input.seenStreaks.includes(days)) {
      return { kind: 'streak', days };
    }
  }
  return null;
}
