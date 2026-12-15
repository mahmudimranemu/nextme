import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  GUEST_USER_ID,
  defaultDraft,
  normalizeDraftAvatar,
  normalizeOnboardingStepId,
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
//
// Guest mode (Imran, 15 Dec 2026): "Continue without an account" sets
// guestMode; finishing onboarding then saves the plan locally only
// (guestDraft kept for later migration to an account) and never touches
// Supabase.
interface OnboardingState {
  draft: OnboardingDraft;
  /** Set once the profile+plan are saved; lets Today work offline. */
  completedPlan: Plan | null;
  completedForUserId: string | null;
  /** True while using the app without an account. */
  guestMode: boolean;
  /** Completed guest answers, kept so sign-up can migrate the plan. */
  guestDraft: OnboardingDraft | null;
  update: (patch: Partial<OnboardingDraft>) => void;
  goToStep: (stepId: OnboardingStepId) => void;
  resetDraft: () => void;
  markCompleted: (userId: string, plan: Plan) => void;
  clearCompleted: () => void;
  setGuestMode: (guest: boolean) => void;
  markGuestCompleted: (draft: OnboardingDraft, plan: Plan) => void;
  /** Guest taps "Create account": restore their answers at the account step. */
  beginGuestSignup: () => void;
  /** After migration to a real account (or sign-out): forget guest state. */
  clearGuest: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      draft: defaultDraft(),
      completedPlan: null,
      completedForUserId: null,
      guestMode: false,
      guestDraft: null,
      // Avatar base derives from the B2 sex answer (no B13 toggle): every
      // patch re-normalises it, so going back and changing sex updates the
      // base and clears hijab for the male base.
      update: (patch) =>
        set((s) => ({ draft: normalizeDraftAvatar({ ...s.draft, ...patch }) })),
      goToStep: (stepId) => set((s) => ({ draft: { ...s.draft, stepId } })),
      resetDraft: () =>
        set((s) =>
          s.guestMode
            ? {
                draft: defaultDraft(),
                guestMode: false,
                guestDraft: null,
                completedPlan: null,
                completedForUserId: null,
              }
            : { draft: defaultDraft() },
        ),
      markCompleted: (userId, plan) =>
        set({
          completedPlan: plan,
          completedForUserId: userId,
          draft: defaultDraft(),
          guestMode: false,
          guestDraft: null,
        }),
      clearCompleted: () =>
        set({
          completedPlan: null,
          completedForUserId: null,
          guestMode: false,
          guestDraft: null,
        }),
      setGuestMode: (guestMode) => set({ guestMode }),
      markGuestCompleted: (draft, plan) =>
        set({
          guestMode: true,
          guestDraft: draft,
          completedPlan: plan,
          completedForUserId: GUEST_USER_ID,
          draft: defaultDraft(),
        }),
      beginGuestSignup: () =>
        set((s) =>
          s.guestDraft ? { draft: { ...s.guestDraft, stepId: 'B17' as OnboardingStepId } } : s,
        ),
      clearGuest: () => set({ guestMode: false, guestDraft: null }),
    }),
    {
      name: 'nextme-onboarding-draft',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      // Merge persisted draft over defaults so new fields never crash resume.
      // normalizeOnboardingStepId maps pre-merge drafts saved on 'B9' (the
      // duplicate "Set your target" step) onto B8, answers intact.
      merge: (persisted, current) => {
        const saved = persisted as Partial<OnboardingState> | undefined;
        const draft = { ...defaultDraft(), ...(saved?.draft ?? {}) };
        const guestDraft = saved?.guestDraft ? { ...defaultDraft(), ...saved.guestDraft } : null;
        return {
          ...current,
          ...saved,
          draft: normalizeDraftAvatar({
            ...draft,
            stepId: normalizeOnboardingStepId(draft.stepId),
          }),
          guestDraft: guestDraft
            ? normalizeDraftAvatar({
                ...guestDraft,
                stepId: normalizeOnboardingStepId(guestDraft.stepId),
              })
            : null,
        };
      },
    },
  ),
);
