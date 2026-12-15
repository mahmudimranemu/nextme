import { EmptyState, colors, typography } from '@nextme/ui';
import React from 'react';
import { ScrollView, Text } from 'react-native';

// Placeholder — Stitch F1-F5. Real screen lands in its milestone (spec §18).
export default function VisionScreen() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.light.mist }} contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={typography.h1}>Vision</Text>
      <EmptyState title="Coming in its milestone" message="Stitch screen F1-F5. This placeholder proves navigation, fonts and design tokens work." />
    </ScrollView>
  );
}
