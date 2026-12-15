import { EmptyState, colors, typography } from '@nextme/ui';
import React from 'react';
import { ScrollView, Text } from 'react-native';

// Placeholder — Stitch A1-B18. Real screen lands in its milestone (spec §18).
export default function OnboardingScreen() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.light.mist }} contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={typography.h1}>Welcome to NextMe</Text>
      <EmptyState title="Coming in its milestone" message="Stitch screen A1-B18. This placeholder proves navigation, fonts and design tokens work." />
    </ScrollView>
  );
}
