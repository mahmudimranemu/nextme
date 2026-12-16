import NetInfo from '@react-native-community/netinfo';
import {
  addDays,
  canUse,
  computeDayTotals,
  computeReminderPlan,
  deriveDayState,
  localDateString,
  mealBudgets,
  minutesOfDayInZone,
  mutationKeys,
  nextSlot,
  normalizeReminderPrefs,
  rankNextMealOptions,
  redistributeRemaining,
  scaleEntryPortion,
  shouldSyncToCloud,
  streakFromLogDates,
  waterPacing,
  weekdayOfDate,
  type DayState,
  type DayTotals,
  type DietPref,
  type FoodLogEntry,
  type MealSlot,
  type PendingMutation,
  type Plan,
  type Portion,
  type RankedMeal,
  type ReminderPrefs,
  type ScheduleMeal,
  type StreakState,
} from '@shapeward/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { fetchSavedProfile, type SavedProfile } from '../../data/profileRepository';
import { isSupabaseConfigured } from '../../data/supabaseClient';
import {
  deleteFoodLog,
  fetchTodayData,
  updateProfileFields,
  upsertDay,
  upsertFavourite,
  upsertFoodLog,
  upsertWeighIn,
} from '../../data/todayRepository';
import { rescheduleAll } from '../../lib/reminders';
import { useSession } from '../auth/useSession';
import { activateGuestToday, draftToLocalProfile } from '../onboarding/guest';
import { useOnboardingStore } from '../onboarding/store';
import { SEED_MEALS, type SeedMeal } from './mealCatalogue';
import { newId, useTodayStore } from './store';

export interface ProfileView {
  displayName: string | null;
  timeZone: string;
  weightUnit: 'kg' | 'lb';
  plan: Plan;
  schedule: { wake: string; sleep: string; meals: ScheduleMeal[] };
  dietPrefs: DietPref[];
  allergens: string[];
  dislikes: string[];
  dietStyle: string;
  startWeightKg: number;
  currentWeightKg: number;
  reminderPrefs: ReturnType<typeof normalizeReminderPrefs>;
  raw: SavedProfile;
}

function toProfileView(saved: SavedProfile): ProfileView | null {
  if (!saved.plan) return null;
  const p = saved.profile as Record<string, unknown>;
  const schedule = (p.schedule as ProfileView['schedule']) ?? {
    wake: '07:00',
    sleep: '23:00',
    meals: [
      { slot: 'breakfast', time: '08:00', enabled: true },
      { slot: 'lunch', time: '13:00', enabled: true },
      { slot: 'snack', time: '16:00', enabled: true },
      { slot: 'dinner', time: '19:30', enabled: true },
      { slot: 'evening_snack', time: '21:00', enabled: false },
    ],
  };
  const startWeightKg = Number(p.startWeightKg ?? 0);
  return {
    displayName: saved.displayName,
    timeZone: saved.timeZone,
    weightUnit: saved.units.weight,
    plan: saved.plan,
    schedule,
    dietPrefs: (p.dietPrefs as DietPref[]) ?? [],
    allergens: (p.allergens as string[]) ?? [],
    dislikes: (p.dislikes as string[]) ?? [],
    dietStyle: String(p.dietStyle ?? 'balanced'),
    startWeightKg,
    currentWeightKg: Number(p.currentWeightKg ?? startWeightKg),
    reminderPrefs: normalizeReminderPrefs(saved.notificationPrefs),
    raw: saved,
  };
}

export interface TodayView {
  loading: boolean;
  /** Using the app without an account; data is local-only. */
  guestMode: boolean;
  profile: ProfileView | null;
  premium: boolean;
  online: boolean;
  date: string;
  nowMinutes: number;
  totals: DayTotals | null;
  dayState: DayState;
  streak: StreakState;
  logs: FoodLogEntry[];
  waterMl: number;
  weighInKg: number | null;
  lastWeighIn: { date: string; weightKg: number } | null;
  weighInDue: boolean;
  next: { slot: MealSlot; tomorrow: boolean; time: string } | null;
  /** Date the next meal belongs to (tomorrow's date in the evening). */
  nextDate: string;
  /** User already tapped "Plan for tomorrow" / chose this meal for nextDate. */
  nextPlanned: boolean;
  suggestion: (RankedMeal & { candidate: SeedMeal }) | null;
  alternatives: (RankedMeal & { candidate: SeedMeal })[];
  slotBudgets: Partial<Record<MealSlot, number>>;
  pacing: ReturnType<typeof waterPacing> | null;
  pendingCount: number;
  syncError: string | null;
  actions: {
    markDone: () => FoodLogEntry | null;
    /** Save the suggested meal as tomorrow's plan (never logs it today). */
    planNextMeal: () => void;
    addEntry: (entry: FoodLogEntry) => void;
    chooseAlternative: (mealId: string) => void;
    addWater: (ml: number) => void;
    saveWeighIn: (kg: number) => void;
    dismissWeighIn: () => void;
    updateEntry: (entry: FoodLogEntry) => void;
    deleteEntry: (id: string) => FoodLogEntry | null;
    restoreEntry: (entry: FoodLogEntry) => void;
    toggleFavourite: (mealId: string, title: string) => void;
    saveReminderSettings: (prefs: ReminderPrefs, schedule: ProfileView['schedule']) => void;
    refresh: () => void;
  };
}

export function useToday(): TodayView {
  const { session, loading: sessionLoading } = useSession();
  const store = useTodayStore();
  const [online, setOnline] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const flushing = useRef(false);

  const userId = session?.user.id ?? null;
  const guestMode = useOnboardingStore((s) => s.guestMode) && !session;
  const profile = useMemo(
    () => (store.profile ? toProfileView(store.profile) : null),
    [store.profile],
  );
  const timeZone = profile?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = localDateString(new Date(), timeZone);
  const nowMinutes = minutesOfDayInZone(new Date(), timeZone);
  const day = store.days[date] ?? { logs: [], waterMl: 0 };
  const plan = profile?.plan ?? null;
  const totals = plan ? computeDayTotals(day.logs, day.waterMl, plan) : null;

  // ----- sync engine -----
  const flushQueue = useCallback(async () => {
    if (
      !userId ||
      flushing.current ||
      !isSupabaseConfigured ||
      !shouldSyncToCloud({ guestMode, hasSession: Boolean(session) })
    )
      return;
    flushing.current = true;
    try {
      // Snapshot; mutations enqueued during flush are handled next pass.
      const queue = [...useTodayStore.getState().queue];
      for (const mutation of queue) {
        try {
          await applyMutation(userId, mutation);
          useTodayStore.getState().ack(mutation.key);
        } catch (e) {
          useTodayStore.getState().fail(mutation.key);
          setSyncError(e instanceof Error ? e.message : 'Sync failed');
          break; // keep order; retry on reconnect/foreground
        }
      }
      if (useTodayStore.getState().queue.length === 0) setSyncError(null);
    } finally {
      flushing.current = false;
    }
  }, [userId, guestMode, session]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Guest: profile comes from the local onboarding answers, never Supabase.
  useEffect(() => {
    if (!guestMode) return;
    const onboarding = useOnboardingStore.getState();
    const todayState = useTodayStore.getState();
    if (onboarding.guestDraft && onboarding.completedPlan && !todayState.profile) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      activateGuestToday(draftToLocalProfile(onboarding.guestDraft, onboarding.completedPlan, tz));
    } else if (todayState.profile) {
      activateGuestToday(todayState.profile);
    }
  }, [guestMode]);

  // Load profile + today from Supabase, merging with local pending state.
  useEffect(() => {
    if (!userId) return;
    store.setUser(userId);
    let cancelled = false;
    (async () => {
      try {
        const saved = await fetchSavedProfile(userId);
        if (cancelled || !saved) return;
        const tz = saved.timeZone;
        const today = localDateString(new Date(), tz);
        const remote = await fetchTodayData(userId, today);
        if (cancelled) return;
        const state = useTodayStore.getState();
        const localDay = state.days[today];
        const pendingKeys = new Set(state.queue.map((m) => m.key));
        // Local pending logs win over remote; remote fills the rest.
        const localLogs = localDay?.logs ?? [];
        const localIds = new Set(localLogs.map((l) => l.id));
        const mergedLogs = [
          ...localLogs,
          ...remote.logs.filter(
            (l) => !localIds.has(l.id) && !pendingKeys.has(mutationKeys.foodLog(l.id)),
          ),
        ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const waterMl = pendingKeys.has(mutationKeys.day(today))
          ? (localDay?.waterMl ?? 0)
          : Math.max(remote.day?.waterMl ?? 0, localDay?.waterMl ?? 0);
        state.setProfile(saved, remote.premium);
        state.setDay(today, { logs: mergedLogs, waterMl });
        if (remote.weighInKg != null && state.weighIns[today] == null) {
          state.setWeighIn(today, remote.weighInKg);
        }
        const dates = new Set([...remote.loggedDates, ...state.loggedDates]);
        if (mergedLogs.length > 0 || waterMl > 0) dates.add(today);
        state.setLoggedDates([...dates].sort());
        setOnline(true);
        void flushQueue();
      } catch {
        if (!cancelled) setOnline(false); // cached day keeps working (J3)
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, tick]);

  // Connectivity + foreground: flush queue, re-plan reminders.
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      const isOnline = Boolean(s.isConnected && s.isInternetReachable !== false);
      setOnline(isOnline);
      if (isOnline) void flushQueue();
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        refresh();
        void flushQueue();
      }
    });
    return () => {
      unsub();
      appState.remove();
    };
  }, [flushQueue, refresh]);

  // ----- derived view model -----
  const enabledMeals = useMemo(
    () => (profile?.schedule.meals ?? []).filter((m) => m.enabled),
    [profile],
  );
  const loggedSlots = useMemo(() => [...new Set(day.logs.map((l) => l.slot))], [day.logs]);
  const next = useMemo(() => {
    if (!profile) return null;
    const slotSchedule = profile.schedule.meals.map((m) => ({
      slot: m.slot,
      time: m.time,
      enabled: m.enabled,
      logged: loggedSlots.includes(m.slot),
    }));
    const result = nextSlot(slotSchedule, nowMinutes);
    const time = profile.schedule.meals.find((m) => m.slot === result.slot)?.time ?? '08:00';
    return { ...result, time };
  }, [profile, loggedSlots, nowMinutes]);

  const slotBudgets = useMemo(() => {
    if (!plan) return {};
    const enabled = enabledMeals.map((m) => m.slot);
    const remainingSlots = enabled.filter((s) => !loggedSlots.includes(s));
    if (!totals || remainingSlots.length === 0) return mealBudgets(plan.dailyKcal, enabled);
    return {
      ...mealBudgets(plan.dailyKcal, enabled),
      ...redistributeRemaining(Math.max(0, totals.kcalLeft), remainingSlots, enabled),
    };
  }, [plan, enabledMeals, loggedSlots, totals]);

  // Evening: next meal is tomorrow's first slot. It still gets a suggestion
  // (green card labelled Tomorrow) with a fresh-day budget — today's
  // remaining kcal/protein must not shrink tomorrow's breakfast.
  const nextDate = next?.tomorrow ? addDays(date, 1) : date;
  const ranked = useMemo(() => {
    if (!profile || !plan || !next) return [];
    const freshBudgets = mealBudgets(
      plan.dailyKcal,
      enabledMeals.map((m) => m.slot),
    );
    const budget = next.tomorrow
      ? (freshBudgets[next.slot] ?? Math.round(plan.dailyKcal / 4))
      : (slotBudgets[next.slot] ?? Math.round(plan.dailyKcal / 4));
    const proteinBase = next.tomorrow
      ? plan.macros.proteinG
      : (totals?.proteinLeftG ?? plan.macros.proteinG);
    const candidates = SEED_MEALS.map((m) => ({
      ...m,
      isFavourite: store.favourites.includes(m.id),
    }));
    return rankNextMealOptions(candidates, {
      slot: next.slot,
      budgetKcal: budget,
      proteinLeftForSlotG: Math.max(10, Math.round((proteinBase * budget) / plan.dailyKcal)),
      dietPrefs: profile.dietPrefs,
      allergens: profile.allergens,
      dislikes: profile.dislikes,
      isPremium: store.premium,
    }) as (RankedMeal & { candidate: SeedMeal })[];
  }, [profile, plan, next, slotBudgets, enabledMeals, totals, store.favourites, store.premium]);

  const chosenId = next ? store.chosen[`${nextDate}:${next.slot}`] : undefined;
  const nextPlanned = Boolean(next?.tomorrow && chosenId);
  const suggestion = ranked.find((r) => r.candidate.id === chosenId) ?? ranked[0] ?? null;
  const alternatives = ranked.filter((r) => r.candidate.id !== suggestion?.candidate.id);

  const dayState: DayState =
    plan && totals
      ? deriveDayState({
          date,
          planStartDate: plan.startDate,
          enabledSlots: enabledMeals.map((m) => m.slot),
          loggedSlots,
          totals,
          waterMl: day.waterMl,
          nowMinutes,
          lastSlotMinutes: Math.max(
            0,
            ...enabledMeals.map((m) => {
              const [h, min] = m.time.split(':').map(Number);
              return (h ?? 0) * 60 + (min ?? 0);
            }),
          ),
        })
      : 'main';

  const streak = useMemo(() => {
    const dates = new Set(store.loggedDates);
    if (day.logs.length > 0 || day.waterMl > 0) dates.add(date);
    return streakFromLogDates([...dates], date);
  }, [store.loggedDates, day.logs.length, day.waterMl, date]);

  const pacing =
    plan && profile
      ? waterPacing({
          waterMl: plan.waterMl,
          loggedMl: day.waterMl,
          wake: profile.schedule.wake,
          sleep: profile.schedule.sleep,
          nowMinutes,
        })
      : null;

  const weighInKg = store.weighIns[date] ?? null;
  const lastWeighIn = useMemo(() => {
    const entries = Object.entries(store.weighIns)
      .filter(([d]) => d < date)
      .sort(([a], [b]) => a.localeCompare(b));
    const last = entries[entries.length - 1];
    return last ? { date: last[0], weightKg: last[1] } : null;
  }, [store.weighIns, date]);
  const weighInDue = Boolean(
    profile &&
      weighInKg == null &&
      store.weighInDismissedDate !== date &&
      profile.reminderPrefs.weighIn &&
      nowMinutes < 12 * 60,
  );

  // Re-plan reminders whenever the inputs change (§11.2 rescheduleAll).
  useEffect(() => {
    if (!profile || !plan) return;
    const reminderPlan = computeReminderPlan({
      prefs: profile.reminderPrefs,
      schedule: profile.schedule.meals,
      wake: profile.schedule.wake,
      sleep: profile.schedule.sleep,
      loggedSlotsToday: loggedSlots,
      anythingLoggedToday: day.logs.length > 0 || day.waterMl > 0,
      waterMlToday: day.waterMl,
      waterTargetMl: plan.waterMl,
      nowMinutes,
      todayWeekday: weekdayOfDate(date),
    });
    void rescheduleAll(reminderPlan);
  }, [profile?.reminderPrefs, profile?.schedule, loggedSlots.join(','), day.waterMl, date]);

  // ----- mutations (local first, queue, sync) -----
  const persistDay = useCallback(
    (logs: FoodLogEntry[], waterMl: number) => {
      const state = useTodayStore.getState();
      state.setDay(date, { logs, waterMl });
      if (logs.length > 0 || waterMl > 0) {
        const dates = new Set(state.loggedDates);
        dates.add(date);
        state.setLoggedDates([...dates].sort());
      }
      state.enqueue({
        key: mutationKeys.day(date),
        kind: 'upsert_day',
        date,
        attempts: 0,
      });
      // Streak write-back (best effort via profile queue).
      const dates = new Set(state.loggedDates);
      if (logs.length > 0 || waterMl > 0) dates.add(date);
      const newStreak = streakFromLogDates([...dates], date);
      state.enqueue({
        key: mutationKeys.profile(),
        kind: 'update_profile',
        fields: { streak: newStreak },
        attempts: 0,
      });
      void flushQueue();
    },
    [date, flushQueue],
  );

  const actions: TodayView['actions'] = {
    markDone: () => {
      // Tomorrow's meal is planned, never logged into today's totals.
      if (!suggestion || !next || next.tomorrow) return null;
      const meal = suggestion.candidate;
      const entry: FoodLogEntry = {
        id: newId(),
        date,
        slot: next.slot,
        source: 'suggested',
        items: [
          {
            name: meal.title,
            portion: 'M',
            kcalLow: Math.round(meal.kcal * 0.95),
            kcalHigh: Math.round(meal.kcal * 1.05),
            kcal: meal.kcal,
            proteinG: meal.proteinG,
            carbsG: meal.carbsG,
            fatG: meal.fatG,
            fibreG: meal.fibreG,
            confidence: 'medium',
          },
        ],
        totalKcal: meal.kcal,
        recipeId: meal.id,
        createdAt: new Date().toISOString(),
      };
      const state = useTodayStore.getState();
      state.enqueue({
        key: mutationKeys.foodLog(entry.id),
        kind: 'upsert_food_log',
        entry,
        attempts: 0,
      });
      persistDay([...day.logs, entry], day.waterMl);
      return entry;
    },
    planNextMeal: () => {
      if (!suggestion || !next) return;
      store.choose(nextDate, next.slot, suggestion.candidate.id);
    },
    addEntry: (entry) => {
      const state = useTodayStore.getState();
      state.enqueue({
        key: mutationKeys.foodLog(entry.id),
        kind: 'upsert_food_log',
        entry,
        attempts: 0,
      });
      persistDay([...day.logs, entry], day.waterMl);
    },
    chooseAlternative: (mealId) => {
      if (!next) return;
      // Free users get 1 unlocked alternative (C6); premium all (C5).
      const gate = canUse(
        'next_meal_alternatives',
        { premium: store.premium },
        { photoUsedToday: 0, menuUsedThisWeek: 0 },
      );
      const unlocked = gate.allowed ? alternatives : alternatives.slice(0, 1);
      if (!unlocked.some((a) => a.candidate.id === mealId)) return;
      store.choose(nextDate, next.slot, mealId);
    },
    addWater: (ml) => {
      const waterMl = Math.max(0, Math.min(10000, day.waterMl + ml));
      persistDay(day.logs, waterMl);
    },
    saveWeighIn: (kg) => {
      const state = useTodayStore.getState();
      state.setWeighIn(date, kg);
      state.enqueue({
        key: mutationKeys.weighIn(date),
        kind: 'upsert_weigh_in',
        date,
        weightKg: kg,
        attempts: 0,
      });
      if (profile) {
        const updatedProfile = {
          ...(profile.raw.profile as Record<string, unknown>),
          currentWeightKg: kg,
        };
        state.setProfile({ ...profile.raw, profile: updatedProfile });
        state.enqueue({
          key: mutationKeys.profile(),
          kind: 'update_profile',
          fields: { profile: updatedProfile },
          attempts: 0,
        });
      }
      void flushQueue();
    },
    dismissWeighIn: () => store.dismissWeighIn(date),
    updateEntry: (entry) => {
      const state = useTodayStore.getState();
      state.enqueue({
        key: mutationKeys.foodLog(entry.id),
        kind: 'upsert_food_log',
        entry,
        attempts: 0,
      });
      persistDay(
        day.logs.map((l) => (l.id === entry.id ? entry : l)),
        day.waterMl,
      );
    },
    deleteEntry: (id) => {
      const removed = day.logs.find((l) => l.id === id) ?? null;
      const state = useTodayStore.getState();
      state.enqueue({
        key: mutationKeys.foodLog(id),
        kind: 'delete_food_log',
        id,
        date,
        attempts: 0,
      });
      persistDay(
        day.logs.filter((l) => l.id !== id),
        day.waterMl,
      );
      return removed;
    },
    restoreEntry: (entry) => {
      const state = useTodayStore.getState();
      state.enqueue({
        key: mutationKeys.foodLog(entry.id),
        kind: 'upsert_food_log',
        entry,
        attempts: 0,
      });
      persistDay([...day.logs, entry], day.waterMl);
    },
    toggleFavourite: (mealId, title) => {
      const state = useTodayStore.getState();
      const adding = !state.favourites.includes(mealId);
      state.toggleFavourite(mealId);
      if (adding) {
        state.enqueue({
          key: mutationKeys.favourite(mealId),
          kind: 'upsert_favourite',
          itemType: 'meal',
          itemId: mealId,
          payload: { title },
          attempts: 0,
        });
        void flushQueue();
      }
    },
    saveReminderSettings: (prefs, schedule) => {
      if (!profile) return;
      const state = useTodayStore.getState();
      const updatedProfile = {
        ...(profile.raw.profile as Record<string, unknown>),
        schedule,
      };
      state.setProfile({
        ...profile.raw,
        profile: updatedProfile,
        notificationPrefs: prefs as unknown as Record<string, unknown>,
      });
      state.enqueue({
        key: mutationKeys.profile(),
        kind: 'update_profile',
        fields: { profile: updatedProfile, notification_prefs: prefs },
        attempts: 0,
      });
      void flushQueue();
    },
    refresh,
  };

  return {
    loading: sessionLoading || (!profile && Boolean(userId)),
    guestMode,
    profile,
    premium: store.premium,
    online,
    date,
    nowMinutes,
    totals,
    dayState,
    streak,
    logs: day.logs,
    waterMl: day.waterMl,
    weighInKg,
    lastWeighIn,
    weighInDue,
    next,
    nextDate,
    nextPlanned,
    suggestion,
    alternatives,
    slotBudgets,
    pacing,
    pendingCount: guestMode ? 0 : store.queue.length,
    syncError,
    actions,
  };
}

async function applyMutation(userId: string, mutation: PendingMutation): Promise<void> {
  const state = useTodayStore.getState();
  switch (mutation.kind) {
    case 'upsert_day': {
      const saved = state.profile;
      const plan = saved?.plan;
      const dayCache = state.days[mutation.date] ?? { logs: [], waterMl: 0 };
      if (!plan) return;
      const totals = computeDayTotals(dayCache.logs, dayCache.waterMl, plan);
      const profileView = saved ? toProfileView(saved) : null;
      const enabled = (profileView?.schedule.meals ?? [])
        .filter((m) => m.enabled)
        .map((m) => m.slot);
      const logged = [...new Set(dayCache.logs.map((l) => l.slot))];
      await upsertDay(userId, mutation.date, {
        kcalEaten: totals.kcalEaten,
        proteinG: totals.proteinG,
        carbsG: totals.carbsG,
        fatG: totals.fatG,
        fibreG: totals.fibreG,
        waterMl: totals.waterMl,
        complete: enabled.length > 0 && enabled.every((s) => logged.includes(s)),
        overBy: totals.overBy,
      });
      return;
    }
    case 'upsert_food_log':
      await upsertFoodLog(userId, mutation.entry);
      return;
    case 'delete_food_log':
      await deleteFoodLog(userId, mutation.id);
      return;
    case 'upsert_weigh_in':
      await upsertWeighIn(userId, mutation.date, mutation.weightKg);
      return;
    case 'update_profile':
      await updateProfileFields(userId, mutation.fields);
      return;
    case 'upsert_favourite':
      await upsertFavourite(userId, mutation.itemType, mutation.itemId, mutation.payload);
      return;
  }
}

export { scaleEntryPortion };
export type { Portion };
