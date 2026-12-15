import { EmptyState, colors, typography } from '@nextme/ui';
import React from 'react';
import { ScrollView, Text } from 'react-native';

// Placeholder — Stitch H1-H4. Real screen lands in its milestone (spec §18).
export default function ProgressScreen() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.light.mist }} contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={typography.h1}>Progress</Text>
      <EmptyState title="Coming in its milestone" message="Stitch screen H1-H4. This placeholder proves navigation, fonts and design tokens work." />
    </ScrollView>
  );
}
