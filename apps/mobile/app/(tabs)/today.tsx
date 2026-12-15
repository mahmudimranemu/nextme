import type { Plan } from '@nextme/domain';
import {
  CalorieRing,
  Disclaimer,
  EmptyState,
  MacroBar,
  WaterGlassRow,
  colors,
  typography,
} from '@nextme/ui';
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { fetchSavedProfile } from '../../src/data/profileRepository';
import { useSession } from '../../src/features/auth/useSession';
import { formatDateLong } from '../../src/features/onboarding/components';
import { useOnboardingStore } from '../../src/features/onboarding/store';

const c = colors.light;

// M2 landing after onboarding: shows the saved plan. Full Today (next meal,
// logging, streak) is M3 — this proves the plan round-tripped to Supabase.
export default function TodayScreen() {
  const { session } = useSession();
  const cachedPlan = useOnboardingStore((s) => s.completedPlan);
  const [plan, setPlan] = useState<Plan | null>(cachedPlan);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let mounted = true;
    fetchSavedProfile(session.user.id)
      .then((saved) => {
        if (!mounted || !saved) return;
        if (saved.plan) setPlan(saved.plan);
        setDisplayName(saved.displayName);
      })
      .catch(() => {
        // Offline: keep showing the cached plan.
      });
    return () => {
      mounted = false;
    };
  }, [session]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.mist }}
      contentContainerStyle={{ padding: 20, paddingTop: 48, gap: 16 }}
    >
      <Text style={typography.h1}>{displayName ? `Hello, ${displayName}` : 'Today'}</Text>
      {plan ? (
        <>
          <View style={{ alignItems: 'center' }}>
            <CalorieRing eatenKcal={0} targetKcal={plan.dailyKcal} />
          </View>
          <MacroBar label="Protein" grams={0} targetG={plan.macros.proteinG} color={c.protein} />
          <MacroBar label="Carbs" grams={0} targetG={plan.macros.carbsG} color={c.carbs} />
          <MacroBar label="Fat" grams={0} targetG={plan.macros.fatG} color={c.fat} />
          <Text style={typography.h3}>Water — {plan.waterGlasses} glasses left today</Text>
          <WaterGlassRow filled={0} total={plan.waterGlasses} />
          {plan.paceKgPerWeek > 0 ? (
            <Text style={[typography.body, { color: c.slate }]}>
              Target {plan.targetWeightKg} kg by {formatDateLong(plan.goalDate)} at{' '}
              {plan.paceKgPerWeek} kg/week.
            </Text>
          ) : null}
          <EmptyState
            title="Your plan is saved"
            message="Meal suggestions, one-tap logging and streaks arrive in the next milestone (M3)."
          />
        </>
      ) : (
        <EmptyState
          title="No plan yet"
          message="Finish onboarding to see your daily budget here."
        />
      )}
      <Disclaimer />
    </ScrollView>
  );
}
