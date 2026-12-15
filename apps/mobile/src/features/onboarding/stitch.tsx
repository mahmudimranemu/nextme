import { MaterialCommunityIcons } from '@expo/vector-icons';
import { palette } from '../../lib/theme';
import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Shared Stitch-design primitives for onboarding (exports in
// docs/design/stitch/README.md). Values from the Stitch Tailwind config:
// evergreen #1F6F5C, coral #FF7A59, lime #C6F24E, ink #14201C, slate
// #5B6B66, mist #F6F8F4, border #E2E8E4, card radius 20, button radius 14,
// page margin 20, Plus Jakarta Sans headings, Inter body.
export const c = palette;
// Opaque pre-composites of Stitch evergreen-soft at 70%/40% over mist/white.
// Translucent fills on elevated Android Pressables render a darker ring in
// the padding area (shadow showing through), leaving a sharp inner rectangle
// on selected cards — opaque fills render as one clean rounded card.
export const evergreenSoft70 = '#E1F5EC';
export const evergreenSoft40 = '#EFFAF7';
export const onEvergreenSoft = '#00382C';

const tBase = {
  headline: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.35,
    color: c.ink,
  },
  title: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.1,
    color: c.ink,
  },
  bodyLg: { fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 24, color: c.ink },
  body: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, color: c.ink },
  bodySlate: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, color: c.slate },
  labelLg: { fontFamily: 'Inter_500Medium', fontSize: 15, lineHeight: 20, color: c.ink },
  labelSm: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: c.ink,
  },
  caption: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: c.slate,
  },
  displayNum: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: c.ink,
  },
} as const;

export const t = new Proxy(tBase, {
  get(target, prop: string) {
    const style = (target as Record<string, Record<string, unknown>>)[prop];
    if (!style) return style;
    // Recolour text styles for dark scheme at read time.
    if (style.color === '#14201C') return { ...style, color: palette.ink };
    if (style.color === '#5B6B66') return { ...style, color: palette.slate };
    return style;
  },
}) as typeof tBase;

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon(props: { name: IconName; size?: number; color?: string }) {
  return (
    <MaterialCommunityIcons
      name={props.name}
      size={props.size ?? 24}
      color={props.color ?? c.evergreen}
    />
  );
}

/**
 * Stitch onboarding chrome: back circle + progress + "n of 14" header,
 * scrollable main, pinned footer CTA (coral, min-height 52, radius 14).
 */
export function StitchScaffold(props: {
  /** 1-based position within the 14 progress steps; omit to hide counter. */
  progressStep?: number;
  progressTotal?: number;
  title?: string;
  subtitle?: string;
  titleRight?: React.ReactNode;
  children: React.ReactNode;
  ctaLabel: string;
  ctaDisabled?: boolean;
  /** Hide the footer CTA entirely (B17 carries its own action buttons). */
  hideCta?: boolean;
  onCta: () => void;
  onBack?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  footerNote?: string;
  hideProgress?: boolean;
}) {
  const total = props.progressTotal ?? 14;
  const fill = props.progressStep != null ? Math.min(1, props.progressStep / total) : undefined;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          {props.onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={props.onBack}
              style={styles.backButton}
            >
              <Icon name="arrow-left" size={22} color={c.ink} />
            </Pressable>
          ) : (
            <View style={{ width: 48 }} />
          )}
          {props.hideProgress ? (
            <View style={{ flex: 1 }} />
          ) : (
            <View
              accessible
              accessibilityLabel={
                props.progressStep != null
                  ? `Step ${props.progressStep} of ${total}`
                  : 'Onboarding progress'
              }
              style={styles.progressTrack}
            >
              {fill != null ? (
                <View style={[styles.progressFill, { width: `${fill * 100}%` }]} />
              ) : null}
            </View>
          )}
          {props.progressStep != null ? (
            <Text style={t.caption}>
              {props.progressStep} of {total}
            </Text>
          ) : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.main}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {props.title ? (
            <View style={styles.titleRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={t.headline}>{props.title}</Text>
                {props.subtitle ? <Text style={t.bodySlate}>{props.subtitle}</Text> : null}
              </View>
              {props.titleRight}
            </View>
          ) : null}
          {props.children}
        </ScrollView>

        <View style={styles.footer}>
          {props.hideCta ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.ctaLabel}
              accessibilityState={{ disabled: !!props.ctaDisabled }}
              disabled={props.ctaDisabled}
              onPress={props.onCta}
              style={({ pressed }) => [
                styles.cta,
                props.ctaDisabled && styles.ctaDisabled,
                pressed && !props.ctaDisabled && styles.ctaPressed,
              ]}
            >
              <Text style={styles.ctaText}>{props.ctaLabel}</Text>
            </Pressable>
          )}
          {props.secondaryLabel ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.secondaryLabel}
              onPress={props.onSecondary}
              style={styles.secondary}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>{props.secondaryLabel}</Text>
            </Pressable>
          ) : null}
          {props.footerNote ? (
            <Text style={[t.caption, { textAlign: 'center' }]}>{props.footerNote}</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function SectionCard(props: { children: React.ReactNode; gap?: number; style?: object }) {
  return (
    <View style={[styles.sectionCard, { gap: props.gap ?? 12 }, props.style]}>
      {props.children}
    </View>
  );
}

/** B1/B4-style option card with icon tile and check_circle when selected. */
export function StitchOptionCard(props: {
  icon: IconName;
  title: string;
  subtitle?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const selected = !!props.selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!props.disabled }}
      accessibilityLabel={props.subtitle ? `${props.title}. ${props.subtitle}` : props.title}
      disabled={props.disabled}
      onPress={props.onPress}
      android_ripple={{ color: 'rgba(31,111,92,0.10)', foreground: false }}
      style={[
        styles.optionCard,
        selected && styles.optionCardSelected,
        props.disabled && styles.disabled,
      ]}
    >
      <View style={[styles.iconTile, selected && styles.iconTileSelected]}>
        <Icon name={props.icon} size={24} color={selected ? '#FFFFFF' : c.evergreen} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={t.title}>{props.title}</Text>
        {props.subtitle ? (
          <Text style={[t.body, { color: selected ? onEvergreenSoft : c.slate }]}>
            {props.subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="check-circle" size={22} color={c.evergreen} /> : null}
    </Pressable>
  );
}

export function StitchChip(props: {
  label: string;
  selected?: boolean;
  tone?: 'default' | 'soft';
  minHeight?: number;
  onPress?: () => void;
}) {
  const selected = !!props.selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={props.label}
      onPress={props.onPress}
      android_ripple={{ color: 'rgba(31,111,92,0.12)', foreground: false }}
      style={[
        styles.chip,
        { minHeight: props.minHeight ?? 44 },
        selected && styles.chipSelected,
        !selected && props.tone === 'soft' && styles.chipSoft,
      ]}
    >
      <Text
        style={[
          t.labelSm,
          selected && { color: '#FFFFFF' },
          !selected && props.tone === 'soft' && { color: onEvergreenSoft },
        ]}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

export function ChipWrap(props: { children: React.ReactNode }) {
  return <View style={styles.chipWrap}>{props.children}</View>;
}

export function StitchInput(props: {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'number-pad' | 'decimal-pad' | 'default' | 'email-address';
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words';
  icon?: IconName;
  suffix?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {props.label ? <Text style={t.title}>{props.label}</Text> : null}
      <View style={[styles.inputRow, focused && styles.inputRowFocused]}>
        {props.icon ? <Icon name={props.icon} size={20} color={c.slate} /> : null}
        <TextInput
          accessibilityLabel={props.label ?? props.placeholder}
          value={props.value}
          onChangeText={props.onChangeText}
          placeholder={props.placeholder}
          placeholderTextColor={c.slate}
          keyboardType={props.keyboardType ?? 'default'}
          secureTextEntry={props.secureTextEntry}
          autoCapitalize={props.autoCapitalize ?? 'none'}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, t.bodyLg]}
        />
        {props.suffix ? <Text style={t.bodySlate}>{props.suffix}</Text> : null}
      </View>
    </View>
  );
}

/** 48×48 mist stepper buttons with centred display number (B2 age pattern). */
export function BigStepper(props: {
  valueLabel: string;
  unitLabel?: string;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
}) {
  return (
    <View style={styles.bigStepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.minusLabel}
        onPress={props.onMinus}
        style={styles.stepperButton}
      >
        <Icon name="minus" size={22} color={c.ink} />
      </Pressable>
      <View style={styles.stepperValueWrap}>
        <Text style={t.displayNum}>{props.valueLabel}</Text>
        {props.unitLabel ? <Text style={t.bodySlate}>{props.unitLabel}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.plusLabel}
        onPress={props.onPlus}
        style={styles.stepperButton}
      >
        <Icon name="plus" size={22} color={c.ink} />
      </Pressable>
    </View>
  );
}

/** Evergreen-accent slider (B3 pattern), PanResponder, no native deps. */
export function StitchSlider(props: {
  value: number;
  min: number;
  max: number;
  step?: number;
  accessibilityLabel: string;
  onValueChange: (value: number) => void;
}) {
  const widthRef = useRef(0);
  const { min, max, step = 1, onValueChange } = props;
  const setFromX = (x: number) => {
    const width = widthRef.current;
    if (width <= 0) return;
    const raw = min + Math.min(1, Math.max(0, x / width)) * (max - min);
    const snapped = Math.round(raw / step) * step;
    onValueChange(Math.min(max, Math.max(min, Math.round(snapped * 10) / 10)));
  };
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => setFromX(e.nativeEvent.locationX),
        onPanResponderMove: (e) => setFromX(e.nativeEvent.locationX),
      }),
    [min, max, step, onValueChange],
  );
  const fraction = Math.min(1, Math.max(0, (props.value - min) / (max - min)));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityValue={{ min, max, now: props.value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onValueChange(
          Math.min(
            max,
            Math.max(min, props.value + (e.nativeEvent.actionName === 'increment' ? step : -step)),
          ),
        )
      }
      onLayout={(e: LayoutChangeEvent) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
      style={styles.slider}
      {...panResponder.panHandlers}
    >
      <View style={styles.sliderTrack} />
      <View style={[styles.sliderFill, { width: `${fraction * 100}%` }]} />
      <View style={[styles.sliderThumb, { left: `${fraction * 100}%` }]} />
    </View>
  );
}

export function CheckboxRow(props: {
  label: string;
  checked: boolean;
  emphasized?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: props.checked }}
      accessibilityLabel={props.label}
      onPress={props.onPress}
      android_ripple={{ color: 'rgba(31,111,92,0.08)', foreground: false }}
      style={[
        styles.checkboxRow,
        !props.last && styles.checkboxRowDivider,
        props.emphasized && props.checked && { backgroundColor: evergreenSoft40 },
      ]}
    >
      <Text style={props.emphasized ? t.labelLg : t.bodyLg}>{props.label}</Text>
      <View
        style={[
          styles.checkbox,
          props.checked && styles.checkboxChecked,
          props.emphasized && { borderColor: c.evergreen },
        ]}
      >
        {props.checked ? <Icon name="check" size={14} color="#FFFFFF" /> : null}
      </View>
    </Pressable>
  );
}

export function StitchToggleRow(props: {
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={t.bodyLg}>{props.label}</Text>
        {props.subtitle ? <Text style={t.bodySlate}>{props.subtitle}</Text> : null}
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

export function InfoCard(props: {
  title?: string;
  message: string;
  caption?: string;
  icon?: IconName;
}) {
  return (
    <View style={styles.infoCard}>
      <Icon name={props.icon ?? 'information-outline'} size={22} color={c.evergreen} />
      <View style={{ flex: 1, gap: 6 }}>
        {props.title ? <Text style={t.title}>{props.title}</Text> : null}
        <Text style={[t.body, { color: onEvergreenSoft }]}>{props.message}</Text>
        {props.caption ? <Text style={t.caption}>{props.caption}</Text> : null}
      </View>
    </View>
  );
}

export function ErrorCard(props: { message: string }) {
  return (
    <View style={styles.errorCard} accessibilityRole="alert">
      <Icon name="alert-circle-outline" size={22} color={c.fitMid} />
      <Text style={[t.body, { flex: 1 }]}>{props.message}</Text>
    </View>
  );
}

const cardShadow = {
  shadowColor: c.ink,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.04,
  shadowRadius: 10,
  elevation: 1,
} as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.mist },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: c.line,
    overflow: 'hidden',
  },
  progressFill: { height: 6, borderRadius: 999, backgroundColor: c.evergreen },
  main: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24, gap: 12 },
  cta: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  ctaPressed: { opacity: 0.85 },
  ctaDisabled: { opacity: 0.5 },
  ctaText: { ...t.labelLg, color: c.ink },
  secondary: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  sectionCard: {
    backgroundColor: c.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    padding: 20,
    ...cardShadow,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 84,
    borderRadius: 20,
    padding: 20,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    overflow: 'hidden',
    ...cardShadow,
  },
  optionCardSelected: {
    backgroundColor: evergreenSoft70,
    borderWidth: 2,
    borderColor: c.evergreen,
    // No elevation/shadow on the selected card: Android draws the shadow
    // through/around the fill and leaves a rectangular inner edge.
    elevation: 0,
    shadowOpacity: 0,
  },
  disabled: { opacity: 0.45 },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileSelected: { backgroundColor: c.evergreen },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 14,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: c.evergreen, borderColor: c.evergreen },
  chipSoft: { backgroundColor: c.evergreenTint, borderColor: c.evergreenTint },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
  },
  inputRowFocused: { borderColor: c.evergreen },
  input: { flex: 1, minHeight: 48, color: c.ink },
  bigStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValueWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  slider: { height: 40, justifyContent: 'center' },
  sliderTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    borderRadius: 999,
    backgroundColor: c.line,
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 999,
    backgroundColor: c.evergreen,
  },
  sliderThumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.evergreen,
    marginLeft: -14,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  checkboxRow: {
    minHeight: 56,
    overflow: 'hidden',
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  checkboxRowDivider: { borderBottomWidth: 1, borderBottomColor: c.line },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: c.evergreen, borderColor: c.evergreen },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    padding: 20,
    minHeight: 64,
    ...cardShadow,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 20,
    backgroundColor: evergreenSoft70,
    borderWidth: 1,
    borderColor: 'rgba(31,111,92,0.2)',
    padding: 20,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 20,
    backgroundColor: c.fitMidTint,
    padding: 20,
  },
});
