import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  defaultDraft,
  type OnboardingDraft,
  type OnboardingStepId,
  type Plan,
} from '@nextme/domain';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Onboarding draft store (spec §3.1: Zustand for the onboarding draft).
// Persisted to AsyncStorage so closing the app mid-onboarding resumes where
// the user left off. AsyncStorage (not MMKV) keeps Expo Go working for
// Imran's testing; it also stores the Supabase session.
interface OnboardingState {
  draft: OnboardingDraft;
  /** Set once the profile+plan are saved; lets Today work offline. */
  completedPlan: Plan | null;
  completedForUserId: string | null;
  update: (patch: Partial<OnboardingDraft>) => void;
  goToStep: (stepId: OnboardingStepId) => void;
  resetDraft: () => void;
  markCompleted: (userId: string, plan: Plan) => void;
  clearCompleted: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      draft: defaultDraft(),
      completedPlan: null,
      completedForUserId: null,
      update: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
      goToStep: (stepId) => set((s) => ({ draft: { ...s.draft, stepId } })),
      resetDraft: () => set({ draft: defaultDraft() }),
      markCompleted: (userId, plan) =>
        set({ completedPlan: plan, completedForUserId: userId, draft: defaultDraft() }),
      clearCompleted: () => set({ completedPlan: null, completedForUserId: null }),
    }),
    {
      name: 'nextme-onboarding-draft',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // Merge persisted draft over defaults so new fields never crash resume.
      merge: (persisted, current) => {
        const saved = persisted as Partial<OnboardingState> | undefined;
        return {
          ...current,
          ...saved,
          draft: { ...defaultDraft(), ...(saved?.draft ?? {}) },
        };
      },
    },
  ),
);
