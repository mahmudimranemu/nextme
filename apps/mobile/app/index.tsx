import { GUEST_USER_ID, resolveEntryGate } from '@shapeward/domain';
import { colors, typography } from '@shapeward/ui';
import { ShapewardWordmark } from '../src/features/brand/ShapewardWordmark';
import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { hasCompletedProfile } from '../src/data/profileRepository';
import { isSupabaseConfigured } from '../src/data/supabaseClient';
import { useSession } from '../src/features/auth/useSession';
import { useOnboardingStore } from '../src/features/onboarding/store';

// App entry gate (M2 + guest mode): signed-in users with a saved plan and
// guests with a saved local plan go to Today; everyone else goes to
// onboarding (which resumes any saved draft).
export default function IndexScreen() {
  const { loading, session } = useSession();
  const completedForUserId = useOnboardingStore((s) => s.completedForUserId);
  const guestMode = useOnboardingStore((s) => s.guestMode);
  const [profileState, setProfileState] = useState<'unknown' | 'complete' | 'incomplete'>(
    'unknown',
  );

  useEffect(() => {
    let mounted = true;
    if (!session) {
      setProfileState('unknown');
      return;
    }
    // Offline fast path: this device already saved a plan for this user.
    if (completedForUserId === session.user.id) {
      setProfileState('complete');
      return;
    }
    hasCompletedProfile(session.user.id)
      .then((complete) => {
        if (mounted) setProfileState(complete ? 'complete' : 'incomplete');
      })
      .catch(() => {
        // Network error: send to onboarding, which can retry the save
        // without losing the draft.
        if (mounted) setProfileState('incomplete');
      });
    return () => {
      mounted = false;
    };
  }, [session, completedForUserId]);

  const gate = resolveEntryGate({
    sessionLoading: loading,
    hasSession: Boolean(session),
    accountPlanComplete: profileState === 'unknown' ? 'unknown' : profileState === 'complete',
    guestMode,
    guestPlanComplete: completedForUserId === GUEST_USER_ID,
  });
  if (gate === 'loading') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.light.mist,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        <ShapewardWordmark size={36} />
        <Text style={[typography.body, { color: colors.light.slate }]}>Shape your body, day by day.</Text>
        <ActivityIndicator color={colors.light.evergreen} />
        {!isSupabaseConfigured ? (
          <Text
            style={[
              typography.small,
              { color: colors.light.slate, paddingHorizontal: 32, textAlign: 'center' },
            ]}
          >
            Supabase keys are missing from .env — onboarding still works, saving needs the keys.
          </Text>
        ) : null}
      </View>
    );
  }

  if (gate === 'today') {
    return <Redirect href="/(tabs)/today" />;
  }
  return <Redirect href="/(onboarding)" />;
}
