import {
  CalorieRing,
  Chip,
  Disclaimer,
  EmptyState,
  MacroBar,
  NextMealCard,
  PrimaryButton,
  SecondaryButton,
  WaterGlassRow,
  colors,
  typography,
} from '@shapeward/ui';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

// M0 component gallery (spec §5.4): visual check for design tokens/components.
export default function GalleryScreen() {
  const [glasses, setGlasses] = useState(5);
  const [selected, setSelected] = useState('Balanced');
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.light.mist }}
      contentContainerStyle={{ padding: 20, gap: 20 }}
    >
      <Text style={typography.h1}>Component gallery</Text>
      <View style={{ alignItems: 'center' }}>
        <CalorieRing eatenKcal={1150} targetKcal={1900} />
      </View>
      <MacroBar label="Protein" grams={82} targetG={119} color={colors.light.protein} />
      <MacroBar label="Carbs" grams={140} targetG={214} color={colors.light.carbs} />
      <MacroBar label="Fat" grams={40} targetG={63} color={colors.light.fat} />
      <WaterGlassRow filled={glasses} total={11} onAdd={() => setGlasses((g) => Math.min(11, g + 1))} />
      <NextMealCard slotLabel="Next meal · Lunch" title="Grilled chicken bowl" kcal={620} fitLabel="Best fit" />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {['Balanced', 'Higher protein', 'Lower carb'].map((label) => (
          <Chip key={label} label={label} selected={selected === label} onPress={() => setSelected(label)} />
        ))}
      </View>
      <PrimaryButton label="Primary button" />
      <SecondaryButton label="Secondary button" />
      <EmptyState title="Nothing here yet" message="Empty states stay friendly, never shaming." />
      <Disclaimer />
    </ScrollView>
  );
}
