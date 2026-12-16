import { kgToLb, weightMorph, type AvatarConfig } from '@shapeward/domain';
import { palette } from '../../lib/theme';
import { minTouchTarget, radius, typography } from '@shapeward/ui';
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

const c = palette;

export function OptionCard(props: {
  title: string;
  subtitle?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!props.selected, disabled: !!props.disabled }}
      accessibilityLabel={props.subtitle ? `${props.title}. ${props.subtitle}` : props.title}
      disabled={props.disabled}
      onPress={props.onPress}
      android_ripple={{ color: 'rgba(31,111,92,0.10)', foreground: false }}
      style={[
        styles.optionCard,
        props.selected && styles.optionCardSelected,
        props.disabled && styles.disabled,
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={typography.h3}>{props.title}</Text>
        {props.subtitle ? (
          <Text style={[typography.small, { color: c.slate }]}>{props.subtitle}</Text>
        ) : null}
      </View>
      <View style={[styles.radio, props.selected && styles.radioSelected]}>
        {props.selected ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

export function NumberField(props: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  suffix?: string;
  placeholder?: string;
  keyboardType?: 'number-pad' | 'decimal-pad' | 'default' | 'email-address';
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={typography.bodyMedium}>{props.label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={props.label}
          value={props.value}
          onChangeText={props.onChangeText}
          placeholder={props.placeholder}
          placeholderTextColor={c.slate}
          keyboardType={props.keyboardType ?? 'decimal-pad'}
          secureTextEntry={props.secureTextEntry}
          autoCapitalize={props.autoCapitalize ?? 'none'}
          autoCorrect={false}
          style={[styles.input, typography.body]}
        />
        {props.suffix ? (
          <Text style={[typography.bodyMedium, { color: c.slate }]}>{props.suffix}</Text>
        ) : null}
      </View>
    </View>
  );
}

export function StepperRow(props: {
  label: string;
  valueLabel: string;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel?: string;
  plusLabel?: string;
}) {
  return (
    <View style={styles.stepperRow}>
      <Text style={[typography.body, { flex: 1 }]}>{props.label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.minusLabel ?? `Decrease ${props.label}`}
        onPress={props.onMinus}
        style={styles.stepperButton}
      >
        <Text style={styles.stepperButtonText}>−</Text>
      </Pressable>
      <Text style={[typography.bodyMedium, styles.stepperValue]}>{props.valueLabel}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.plusLabel ?? `Increase ${props.label}`}
        onPress={props.onPlus}
        style={styles.stepperButton}
      >
        <Text style={styles.stepperButtonText}>+</Text>
      </Pressable>
    </View>
  );
}

export function ToggleRow(props: {
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={typography.body}>{props.label}</Text>
        {props.subtitle ? (
          <Text style={[typography.small, { color: c.slate }]}>{props.subtitle}</Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={props.label}
        value={props.value}
        onValueChange={props.onValueChange}
        trackColor={{ false: c.line, true: c.evergreen }}
        thumbColor={c.surface}
      />
    </View>
  );
}

export function ErrorBox(props: { message: string }) {
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <Text style={[typography.small, { color: c.ink }]}>{props.message}</Text>
    </View>
  );
}

export function InfoBox(props: { title?: string; message: string; tone?: 'evergreen' | 'lime' }) {
  return (
    <View
      style={[
        styles.infoBox,
        { backgroundColor: props.tone === 'lime' ? c.limeTint : c.evergreenTint },
      ]}
    >
      {props.title ? <Text style={typography.h3}>{props.title}</Text> : null}
      <Text style={typography.body}>{props.message}</Text>
    </View>
  );
}

export function StatCard(props: { label: string; value: string; subtitle?: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={[typography.caption, { color: c.slate }]}>{props.label}</Text>
      <Text style={[typography.numberL, { fontSize: 32 }]}>{props.value}</Text>
      {props.subtitle ? (
        <Text style={[typography.small, { color: c.slate }]}>{props.subtitle}</Text>
      ) : null}
    </View>
  );
}

const SKIN_TONES = [
  '#F6E0D2',
  '#F0CDB2',
  '#E4B48F',
  '#C98E5F',
  '#A96B3F',
  '#7E4C2A',
  '#5A3620',
  '#3E2417',
];
export const skinToneColor = (index: number): string => SKIN_TONES[index] ?? SKIN_TONES[3]!;

/**
 * Clean 2D silhouette placeholder for the avatar (real 3D is M6).
 * Body width follows the domain BMI→morph mapping (§9.2).
 */
export function Silhouette(props: { avatar: AvatarConfig; bmiValue: number; size?: number }) {
  const size = props.size ?? 220;
  const morph = weightMorph(props.bmiValue); // 0 lean … 1 fuller
  const bodyHalfWidth = 26 + morph * 34; // svg units, viewBox 200x280
  const skin = skinToneColor(props.avatar.skinTone);
  const clothing =
    props.avatar.clothing === 'athletic'
      ? c.evergreen
      : props.avatar.clothing === 'modest'
        ? c.slate
        : c.coral;
  const cx = 100;
  const shoulderY = 78;
  const hipY = 178;
  const bodyPath = [
    `M ${cx - bodyHalfWidth * 0.72} ${shoulderY}`,
    `C ${cx - bodyHalfWidth} ${shoulderY + 40}, ${cx - bodyHalfWidth} ${hipY - 30}, ${cx - bodyHalfWidth * 0.78} ${hipY}`,
    `L ${cx - 16} ${262}`,
    `L ${cx - 4} ${262}`,
    `L ${cx} ${196}`,
    `L ${cx + 4} ${262}`,
    `L ${cx + 16} ${262}`,
    `L ${cx + bodyHalfWidth * 0.78} ${hipY}`,
    `C ${cx + bodyHalfWidth} ${hipY - 30}, ${cx + bodyHalfWidth} ${shoulderY + 40}, ${cx + bodyHalfWidth * 0.72} ${shoulderY}`,
    `C ${cx + 18} ${shoulderY - 10}, ${cx - 18} ${shoulderY - 10}, ${cx - bodyHalfWidth * 0.72} ${shoulderY}`,
    'Z',
  ].join(' ');
  return (
    <View
      accessible
      accessibilityLabel="Illustrated silhouette of your avatar"
      style={{ alignItems: 'center' }}
    >
      <Svg width={size} height={(size * 280) / 200} viewBox="0 0 200 280">
        <Ellipse cx={cx} cy={268} rx={52} ry={8} fill={c.line} />
        <Path d={bodyPath} fill={clothing} />
        <Circle cx={cx} cy={44} r={26} fill={skin} />
        {props.avatar.hijab ? (
          <Path
            d={`M ${cx - 30} 52 A 30 30 0 0 1 ${cx + 30} 52 L ${cx + 34} 96 L ${cx - 34} 96 Z`}
            fill={c.evergreen}
            opacity={0.92}
          />
        ) : props.avatar.hair > 0 ? (
          <Path
            d={`M ${cx - 26} 44 A 26 26 0 0 1 ${cx + 26} 44 L ${cx + 26} 34 A 26 20 0 0 0 ${cx - 26} 34 Z`}
            fill={c.ink}
          />
        ) : null}
        {props.avatar.hijab ? <Circle cx={cx} cy={46} r={19} fill={skin} /> : null}
      </Svg>
    </View>
  );
}

// ---------- display helpers ----------
export function formatWeight(kg: number, unit: 'kg' | 'lb'): string {
  return unit === 'kg' ? `${Math.round(kg * 10) / 10} kg` : `${kgToLb(kg)} lb`;
}

export function formatDateLong(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function shiftTime(hhmm: string, deltaMinutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = ((((h ?? 0) * 60 + (m ?? 0) + deltaMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: c.line,
    padding: 16,
    minHeight: minTouchTarget,
  },
  optionCardSelected: { borderColor: c.evergreen, backgroundColor: c.evergreenTint },
  disabled: { opacity: 0.45 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: c.slate,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: c.evergreen },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.evergreen },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.surface,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  input: { flex: 1, color: c.ink, minHeight: 48 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 64,
  },
  stepperButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.button,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: { ...typography.h3, color: c.evergreen },
  stepperValue: { minWidth: 76, textAlign: 'center' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.line,
    padding: 16,
    minHeight: 64,
  },
  errorBox: {
    backgroundColor: c.fitMidTint,
    borderRadius: radius.card,
    padding: 16,
  },
  infoBox: { borderRadius: radius.card, padding: 16, gap: 6 },
  statCard: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.line,
    padding: 16,
    gap: 4,
  },
});
