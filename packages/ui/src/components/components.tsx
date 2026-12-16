import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, minTouchTarget, radius, screenPadding, typography } from '../tokens';

const c = colors.light;

// --- Buttons (spec §5.4) ---
export function PrimaryButton(props: { label: string; onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.primaryButton, props.disabled && styles.disabled]}
    >
      <Text style={styles.primaryButtonText}>{props.label}</Text>
    </Pressable>
  );
}

export function SecondaryButton(props: { label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={styles.secondaryButton}
    >
      <Text style={styles.secondaryButtonText}>{props.label}</Text>
    </Pressable>
  );
}

export function Chip(props: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!props.selected }}
      onPress={props.onPress}
      android_ripple={{ color: 'rgba(31,111,92,0.12)', foreground: false }}
      style={[styles.chip, props.selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, props.selected && styles.chipTextSelected]}>
        {props.label}
      </Text>
    </Pressable>
  );
}

// --- Calorie ring (SVG-based; Skia can replace behind this API later) ---
export function CalorieRing(props: { eatenKcal: number; targetKcal: number; size?: number }) {
  const size = props.size ?? 180;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fraction = Math.min(1, props.targetKcal > 0 ? props.eatenKcal / props.targetKcal : 0);
  const left = Math.max(0, props.targetKcal - props.eatenKcal);
  const over = props.eatenKcal > props.targetKcal;
  return (
    <View
      accessible
      accessibilityLabel={`${left} kilocalories left of ${props.targetKcal}`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.line}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? c.fitMid : c.evergreen}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference * fraction} ${circumference}`}
        />
      </Svg>
      <Text style={typography.numberL}>{left}</Text>
      <Text style={[typography.small, { color: c.slate }]}>kcal left</Text>
    </View>
  );
}

export function MacroBar(props: { label: string; grams: number; targetG: number; color: string }) {
  const fraction = Math.min(1, props.targetG > 0 ? props.grams / props.targetG : 0);
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.rowBetween}>
        <Text style={typography.small}>{props.label}</Text>
        <Text style={[typography.small, { color: c.slate }]}>
          {props.grams} / {props.targetG} g
        </Text>
      </View>
      <View style={styles.barTrack}>
        <View
          style={[styles.barFill, { width: `${fraction * 100}%`, backgroundColor: props.color }]}
        />
      </View>
    </View>
  );
}

export function WaterGlassRow(props: { filled: number; total: number; onAdd?: () => void }) {
  return (
    <View style={styles.rowBetween}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {Array.from({ length: props.total }, (_, i) => (
          <View
            key={i}
            style={[
              styles.glass,
              i < props.filled && { backgroundColor: c.water, borderColor: c.water },
            ]}
          />
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a glass of water"
        onPress={props.onAdd}
        style={styles.addButton}
      >
        <Text style={styles.addButtonText}>+1 glass</Text>
      </Pressable>
    </View>
  );
}

export function NextMealCard(props: {
  slotLabel: string;
  title: string;
  kcal: number;
  fitLabel?: string;
  onDone?: () => void;
  onChange?: () => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={[typography.caption, { color: c.slate }]}>{props.slotLabel}</Text>
      <Text style={typography.h3}>{props.title}</Text>
      <Text style={[typography.small, { color: c.slate }]}>
        ~{props.kcal} kcal{props.fitLabel ? ` · ${props.fitLabel}` : ''}
      </Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton label="Done" onPress={props.onDone} />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton label="Change meal" onPress={props.onChange} />
        </View>
      </View>
    </View>
  );
}

export function OnboardingScaffold(props: {
  step: number;
  totalSteps: number;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  ctaLabel: string;
  ctaDisabled?: boolean;
  onCta?: () => void;
  onBack?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const progress = Math.min(1, props.step / Math.max(1, props.totalSteps));
  return (
    <KeyboardAvoidingView
      style={styles.scaffold}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        accessible
        accessibilityLabel={`Step ${props.step} of ${props.totalSteps}`}
        style={styles.progressTrack}
      >
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
      {props.onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={props.onBack}
          style={{ minHeight: minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
        >
          <Text style={[typography.bodyMedium, { color: c.evergreen }]}>← Back</Text>
        </Pressable>
      ) : null}
      <Text style={typography.h1}>{props.title}</Text>
      {props.subtitle ? (
        <Text style={[typography.body, { color: c.slate }]}>{props.subtitle}</Text>
      ) : null}
      <ScrollView
        style={{ flex: 1, marginTop: 8 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {props.children}
      </ScrollView>
      <PrimaryButton label={props.ctaLabel} onPress={props.onCta} disabled={props.ctaDisabled} />
      {props.secondaryLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.secondaryLabel}
          onPress={props.onSecondary}
          style={{ minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={[typography.bodyMedium, { color: c.evergreen }]}>
            {props.secondaryLabel}
          </Text>
        </Pressable>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function EmptyState(props: { title: string; message: string }) {
  return (
    <View style={[styles.card, { alignItems: 'center', gap: 8 }]}>
      <Text style={typography.h3}>{props.title}</Text>
      <Text style={[typography.body, { color: c.slate, textAlign: 'center' }]}>
        {props.message}
      </Text>
    </View>
  );
}

export function Disclaimer(props: { text?: string }) {
  return (
    <Text style={[typography.caption, { color: c.slate }]}>
      {props.text ??
        'Shapeward gives general wellness guidance, not medical advice. Body visuals are a motivational illustration, not a prediction.'}
    </Text>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    backgroundColor: c.coral,
    borderRadius: radius.button,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryButtonText: { ...typography.bodyMedium, color: c.ink },
  secondaryButton: {
    borderColor: c.evergreen,
    borderWidth: 1.5,
    borderRadius: radius.button,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: c.surface,
  },
  secondaryButtonText: { ...typography.bodyMedium, color: c.evergreen },
  disabled: { opacity: 0.5 },
  chip: {
    borderRadius: radius.chip,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
    minHeight: minTouchTarget,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: c.evergreenTint, borderColor: c.evergreen },
  chipText: { ...typography.small, color: c.ink },
  chipTextSelected: { color: c.evergreen, fontFamily: 'Inter_500Medium' },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    padding: 16,
    shadowColor: c.ink,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: c.line, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 999 },
  glass: { width: 18, height: 26, borderRadius: 4, borderWidth: 1.5, borderColor: c.water },
  addButton: {
    backgroundColor: c.evergreenTint,
    borderRadius: radius.button,
    minHeight: minTouchTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  addButtonText: { ...typography.bodyMedium, color: c.evergreen },
  scaffold: { flex: 1, backgroundColor: c.mist, padding: screenPadding, paddingTop: 48, gap: 12 },
  progressTrack: { height: 6, borderRadius: 999, backgroundColor: c.line, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: c.evergreen, borderRadius: 999 },
});
