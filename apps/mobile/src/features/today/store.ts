import AsyncStorage from '@react-native-async-storage/async-storage';
import { GUEST_USER_ID, type FoodLogEntry, type PendingMutation } from '@nextme/domain';
import { queueReducer } from '@nextme/domain';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SavedProfile } from '../../data/profileRepository';

// Offline-first Today cache (J3): the full day works from this store;
// mutations queue here and sync to Supabase when online. Persisted so a
// killed app never loses a log.

export interface DayCache {
  logs: FoodLogEntry[];
  waterMl: number;
}

interface TodayState {
  userId: string | null;
  profile: SavedProfile | null;
  premium: boolean;
  days: Record<string, DayCache>;
  weighIns: Record<string, number>;
  loggedDates: string[];
  queue: PendingMutation[];
  /** Chosen swap per `${date}:${slot}` → catalogue meal id. */
  chosen: Record<string, string>;
  favourites: string[];
  weighInDismissedDate: string | null;
  photoUsed: { date: string | null; used: number };
  menuUsed: { week: string | null; used: number };
  setUser: (userId: string | null) => void;
  /** Guest → account: keep all local data, swap identity, queue migration. */
  adoptGuestData: (userId: string, mutations: PendingMutation[]) => void;
  setProfile: (profile: SavedProfile | null, premium?: boolean) => void;
  setDay: (date: string, day: DayCache) => void;
  setWeighIn: (date: string, kg: number) => void;
  setLoggedDates: (dates: string[]) => void;
  enqueue: (mutation: PendingMutation) => void;
  ack: (key: string) => void;
  fail: (key: string) => void;
  choose: (date: string, slot: string, mealId: string) => void;
  toggleFavourite: (mealId: string) => void;
  dismissWeighIn: (date: string) => void;
  setPhotoUsed: (date: string, used: number) => void;
  setMenuUsed: (week: string, used: number) => void;
  clearAll: () => void;
}

const empty = {
  userId: null,
  profile: null,
  premium: false,
  days: {},
  weighIns: {},
  loggedDates: [],
  queue: [],
  chosen: {},
  favourites: [],
  weighInDismissedDate: null,
  photoUsed: { date: null, used: 0 },
  menuUsed: { week: null, used: 0 },
};

export const useTodayStore = create<TodayState>()(
  persist(
    (set) => ({
      ...empty,
      setUser: (userId) =>
        set((s) => (s.userId === userId ? s : { ...empty, userId })),
      adoptGuestData: (userId, mutations) =>
        set((s) => ({
          userId,
          // Guest-era queue entries are superseded by the migration replay
          // (same idempotent keys), so start the queue from the migration.
          queue: mutations.reduce(
            (queue, mutation) => queueReducer(queue, { type: 'enqueue', mutation }),
            [] as PendingMutation[],
          ),
          premium: s.premium,
        })),
      setProfile: (profile, premium) =>
        set((s) => ({ profile, premium: premium ?? s.premium })),
      setDay: (date, day) => set((s) => ({ days: { ...s.days, [date]: day } })),
      setWeighIn: (date, kg) =>
        set((s) => ({ weighIns: { ...s.weighIns, [date]: kg } })),
      setLoggedDates: (loggedDates) => set({ loggedDates }),
      enqueue: (mutation) =>
        set((s) => {
          // Guests are local-only: no cloud queue to spin or retry. Their
          // data migrates from days/weighIns/favourites on sign-up.
          if (s.userId === GUEST_USER_ID) return s;
          // Profile field updates merge instead of replacing, so a streak
          // write-back never clobbers a pending settings save (same key).
          if (mutation.kind === 'update_profile') {
            const existing = s.queue.find(
              (m) => m.key === mutation.key && m.kind === 'update_profile',
            );
            if (existing && existing.kind === 'update_profile') {
              mutation = {
                ...mutation,
                fields: { ...existing.fields, ...mutation.fields },
              };
            }
          }
          return { queue: queueReducer(s.queue, { type: 'enqueue', mutation }) };
        }),
      ack: (key) => set((s) => ({ queue: queueReducer(s.queue, { type: 'ack', key }) })),
      fail: (key) => set((s) => ({ queue: queueReducer(s.queue, { type: 'fail', key }) })),
      choose: (date, slot, mealId) =>
        set((s) => ({ chosen: { ...s.chosen, [`${date}:${slot}`]: mealId } })),
      toggleFavourite: (mealId) =>
        set((s) => ({
          favourites: s.favourites.includes(mealId)
            ? s.favourites.filter((f) => f !== mealId)
            : [...s.favourites, mealId],
        })),
      dismissWeighIn: (date) => set({ weighInDismissedDate: date }),
      setPhotoUsed: (date, used) => set({ photoUsed: { date, used } }),
      setMenuUsed: (week, used) => set({ menuUsed: { week, used } }),
      clearAll: () => set({ ...empty }),
    }),
    {
      name: 'nextme-today-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export function newId(): string {
  // RFC4122 v4 from Math.random — ids only need uniqueness for upserts.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
