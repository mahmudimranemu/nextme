import { Disclaimer, EmptyState, SecondaryButton, colors, typography } from '@nextme/ui';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, Text } from 'react-native';
import { supabase } from '../../src/data/supabaseClient';
import { useSession } from '../../src/features/auth/useSession';
import { useOnboardingStore } from '../../src/features/onboarding/store';

const c = colors.light;

// Minimal M2 profile: account + sign-out so onboarding can be re-tested.
// Full settings/privacy/subscription screens are M7/M9 (I1–I4).
export default function ProfileScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { completedPlan, clearCompleted, resetDraft } = useOnboardingStore();

  const signOut = async () => {
    await supabase?.auth.signOut();
    clearCompleted();
    router.replace('/');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.mist }}
      contentContainerStyle={{ padding: 20, paddingTop: 48, gap: 16 }}
    >
      <Text style={typography.h1}>Profile</Text>
      <EmptyState
        title={session?.user.email ?? 'Not signed in'}
        message={
          completedPlan
            ? `Plan: ${completedPlan.dailyKcal.toLocaleString()} kcal/day, ${completedPlan.waterGlasses} glasses of water. Settings, reminders and privacy controls arrive in later milestones.`
            : 'Settings, reminders and privacy controls arrive in later milestones.'
        }
      />
      {session ? <SecondaryButton label="Sign out" onPress={() => void signOut()} /> : null}
      {__DEV__ ? (
        <SecondaryButton
          label="Dev: restart onboarding"
          onPress={() => {
            resetDraft();
            router.replace('/(onboarding)');
          }}
        />
      ) : null}
      <Text style={[typography.small, { color: c.slate }]}>
        NextMe gives general wellness guidance, not medical advice.
      </Text>
      <Disclaimer />
    </ScrollView>
  );
}
