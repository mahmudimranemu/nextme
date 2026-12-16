import { palette, useBottomInset } from '../../lib/theme';
import {
  formatTime12,
  kgToLb,
  lbToKg,
  scaleEntryPortion,
  SLOT_LABELS,
  type FoodLogEntry,
  type MealSlot,
  type Portion,
  type RankedMeal,
} from '@shapeward/domain';
import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, t } from '../onboarding/stitch';
import { MealHero, MealThumb } from '../meals/mealImages';
import type { SeedMeal } from './mealCatalogue';
import type { TodayView } from './useToday';

// Stitch tokens beyond packages/ui (from export Tailwind config).
export const c = palette;
export const limeSoft = '#EEFFBF';
export const onLimeSoft = '#273500';
export const waterSoft = '#E3F3FF';
export const onWaterSoft = '#00354A';
export const overSoft = '#FFEEDD';
export const onOverSoft = '#452B00';
export const coralSoft = '#FFEDE9';
export const onCoralSoft = '#621100';
export const onTrackSoft = '#C0FFD7';
export const onOnTrackSoft = '#003821';

export const card = {
  backgroundColor: c.surface,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: c.line,
  padding: 20,
  shadowColor: c.ink,
  shadowOpacity: 0.04,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 2 },
  elevation: 1,
} as const;

export function StreakPill(props: { streak: number; day1?: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`${props.streak} day streak`}
      style={[
        styles.streakPill,
        props.day1
          ? { backgroundColor: coralSoft, borderWidth: 1, borderColor: c.coral }
          : { backgroundColor: c.coral },
      ]}
    >
      <Icon name="fire" size={18} color={props.day1 ? onCoralSoft : c.ink} />
      <Text style={[t.labelSm, { color: props.day1 ? onCoralSoft : c.ink }]}>{props.streak}</Text>
    </View>
  );
}

export function OfflineBanner() {
  return (
    <View style={styles.offlineBanner} accessibilityRole="text">
      <Icon name="cloud-off-outline" size={18} color={c.slate} />
      <Text style={[t.caption, { color: c.ink, flex: 1 }]}>
        You're offline. Water and weight still save and will sync later.
      </Text>
    </View>
  );
}

export function NextMealCard(props: {
  slot: MealSlot;
  time: string;
  meal: SeedMeal;
  kcalLeft: number;
  dietBadges: string[];
  offline: boolean;
  /** Evening: this is tomorrow's first meal — plan it, don't log it today. */
  tomorrow?: boolean;
  /** Already saved as tomorrow's plan. */
  planned?: boolean;
  onDone: () => void;
  onChange: () => void;
  onLogPhoto: () => void;
}) {
  const photoDisabled = props.offline || Boolean(props.tomorrow);
  return (
    <View style={styles.nextMealCard}>
      <View style={styles.rowBetween}>
        <Text style={[t.labelSm, { color: '#FFFFFF' }]}>
          {props.tomorrow ? 'Tomorrow · ' : ''}
          {SLOT_LABELS[props.slot]} · {formatTime12(props.time)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {props.dietBadges.slice(0, 1).map((b) => (
            <View key={b} style={styles.badgeDark}>
              <Text style={[t.caption, { color: '#FFFFFF' }]}>{b}</Text>
            </View>
          ))}
          {props.meal.tag ? (
            <View style={[styles.badgeDark, { backgroundColor: c.lime }]}>
              <Text style={[t.caption, { color: c.ink }]}>{props.meal.tag}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <MealThumb id={props.meal.id} name={props.meal.title} size={76} radius={16} />
        <View style={{ flex: 1 }}>
          <Text style={[t.title, { color: '#FFFFFF' }]}>{props.meal.title}</Text>
          <Text style={[t.body, { color: 'rgba(255,255,255,0.9)', marginTop: 4 }]}>
            ≈{props.meal.kcal} kcal · {props.meal.proteinG} g protein
            {props.tomorrow
              ? ' · planned for tomorrow'
              : ` · fits your ${props.kcalLeft.toLocaleString()} kcal left`}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            props.tomorrow
              ? props.planned
                ? `${props.meal.title} planned for tomorrow`
                : `Plan ${props.meal.title} for tomorrow`
              : `Mark ${props.meal.title} done`
          }
          accessibilityState={{ disabled: Boolean(props.tomorrow && props.planned) }}
          disabled={Boolean(props.tomorrow && props.planned)}
          onPress={props.onDone}
          style={[
            styles.mealAction,
            { backgroundColor: c.coral },
            props.tomorrow && props.planned && { opacity: 0.75 },
          ]}
        >
          <Text style={[t.labelSm, { color: c.ink }]}>
            {props.tomorrow ? (props.planned ? 'Planned ✓' : 'Plan for tomorrow') : 'Done ✓'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change meal"
          onPress={props.onChange}
          style={styles.mealActionGhost}
        >
          <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Change</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            props.tomorrow
              ? 'Log photo tomorrow'
              : props.offline
                ? 'Log photo, needs internet'
                : 'Log photo'
          }
          accessibilityState={{ disabled: photoDisabled }}
          disabled={photoDisabled}
          onPress={props.onLogPhoto}
          style={[styles.mealActionGhost, photoDisabled && { opacity: 0.55 }]}
        >
          <Icon name="camera-outline" size={16} color="#FFFFFF" />
          <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Log photo</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Graceful hero when no catalogue meal fits the user's rules for the slot. */
export function NextMealEmptyCard(props: {
  slot: MealSlot;
  time: string;
  tomorrow?: boolean;
  offline: boolean;
  onLogPhoto: () => void;
  onBrowseRecipes: () => void;
}) {
  const photoDisabled = props.offline || Boolean(props.tomorrow);
  return (
    <View style={styles.nextMealCard}>
      <Text style={[t.labelSm, { color: '#FFFFFF' }]}>
        {props.tomorrow ? 'Tomorrow · ' : ''}
        {SLOT_LABELS[props.slot]} · {formatTime12(props.time)}
      </Text>
      <View>
        <Text style={[t.title, { color: '#FFFFFF' }]}>Your next meal, your choice</Text>
        <Text style={[t.body, { color: 'rgba(255,255,255,0.9)', marginTop: 4 }]}>
          No suggestion fits your preferences for this slot yet — pick a recipe or log what you eat
          and we'll count it.
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse recipes"
          onPress={props.onBrowseRecipes}
          style={[styles.mealAction, { backgroundColor: c.coral }]}
        >
          <Text style={[t.labelSm, { color: c.ink }]}>Browse recipes</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            props.tomorrow
              ? 'Log photo tomorrow'
              : props.offline
                ? 'Log photo, needs internet'
                : 'Log photo'
          }
          accessibilityState={{ disabled: photoDisabled }}
          disabled={photoDisabled}
          onPress={props.onLogPhoto}
          style={[styles.mealActionGhost, photoDisabled && { opacity: 0.55 }]}
        >
          <Icon name="camera-outline" size={16} color="#FFFFFF" />
          <Text style={[t.labelSm, { color: '#FFFFFF' }]}>Log photo</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function CalorieCard(props: { view: TodayView }) {
  const { totals, profile, dayState } = props.view;
  if (!totals || !profile) return null;
  const target = profile.plan.dailyKcal;
  const over = totals.overBy > 0;
  const size = 112;
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const fraction = Math.min(1, totals.kcalEaten / target);
  const ringColor = over ? c.fitMid : dayState === 'complete' ? c.fitGood : c.evergreen;
  const macros = [
    {
      label: 'Protein',
      left: totals.proteinLeftG,
      total: profile.plan.macros.proteinG,
      color: c.protein,
    },
    { label: 'Carbs', left: totals.carbsLeftG, total: profile.plan.macros.carbsG, color: c.carbs },
    { label: 'Fat', left: totals.fatLeftG, total: profile.plan.macros.fatG, color: c.fat },
    {
      label: 'Fibre',
      left: totals.fibreLeftG,
      total: profile.plan.macros.fibreG,
      color: c.fitGood,
    },
  ];
  return (
    <View style={[card, { gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View
          accessible
          accessibilityLabel={
            over
              ? `${totals.overBy} kilocalories over today`
              : `${totals.kcalLeft} kilocalories left of ${target}`
          }
          style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
        >
          <Svg
            width={size}
            height={size}
            style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
          >
            <Circle cx={56} cy={56} r={r} stroke={c.line} strokeWidth={10} fill="none" />
            <Circle
              cx={56}
              cy={56}
              r={r}
              stroke={ringColor}
              strokeWidth={10}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circumference * fraction} ${circumference}`}
            />
          </Svg>
          <Text style={[t.title, over && { color: onOverSoft }]}>
            {(over ? totals.overBy : totals.kcalLeft).toLocaleString()}
          </Text>
          <Text style={[t.caption, over && { color: onOverSoft }]}>
            {over ? 'kcal over' : 'kcal left'}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[t.labelLg, over && { color: onOverSoft }]}>
            {over
              ? `${totals.overBy.toLocaleString()} kcal over today`
              : `${totals.kcalLeft.toLocaleString()} kcal left${dayState === 'complete' ? ' · On track' : ''}`}
          </Text>
          <Text style={t.bodySlate}>
            {target.toLocaleString()} target · {totals.kcalEaten.toLocaleString()} eaten
          </Text>
        </View>
      </View>
      {dayState !== 'complete' && !over ? (
        <View style={styles.macroGrid}>
          {macros.map((m) => (
            <View key={m.label} style={{ width: '47%', gap: 4 }}>
              <View style={styles.rowBetween}>
                <Text style={t.caption}>{m.label}</Text>
                <Text style={[t.caption, { color: c.ink }]}>{m.left} g left</Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      backgroundColor: m.color,
                      width: `${Math.min(100, ((m.total - m.left) / Math.max(1, m.total)) * 100)}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function WaterCard(props: { view: TodayView; onAdd: () => void; onOpen: () => void }) {
  const { totals, profile, pacing } = props.view;
  if (!totals || !profile) return null;
  const total = profile.plan.waterGlasses;
  const drunk = totals.glassesDrunk;
  const reached = drunk >= total;
  const endTime = formatTime12(
    `${String((Number(profile.schedule.sleep.split(':')[0]) + 23) % 24).padStart(2, '0')}:${profile.schedule.sleep.split(':')[1]}`,
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Water, ${drunk} of ${total} glasses. Open water detail`}
      onPress={props.onOpen}
      style={[card, { gap: 8 }]}
    >
      <View style={styles.rowBetween}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="water" size={20} color={c.water} />
          <Text style={t.title}>
            Water · {drunk} of {total}
          </Text>
        </View>
        {reached ? (
          <View style={[styles.waterPill, { backgroundColor: onTrackSoft }]}>
            <Text style={[t.labelSm, { color: onOnTrackSoft }]}>Goal reached</Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add one glass of water"
            onPress={props.onAdd}
            style={[styles.waterPill, { backgroundColor: waterSoft, minHeight: 36 }]}
          >
            <Text style={[t.labelSm, { color: onWaterSoft }]}>+1 glass</Text>
          </Pressable>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[
              styles.glassCell,
              i < drunk
                ? { backgroundColor: c.water }
                : {
                    backgroundColor: waterSoft,
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: c.water,
                  },
            ]}
          >
            <Icon
              name={i < drunk ? 'cup-water' : 'plus'}
              size={16}
              color={i < drunk ? '#001E2C' : onWaterSoft}
            />
          </View>
        ))}
      </View>
      <Text style={t.caption}>
        {reached
          ? 'Water goal reached — nicely done.'
          : drunk === 0
            ? 'Start with your morning glass'
            : pacing && !pacing.onTrack
              ? `${totals.glassesLeft} more before ${endTime} to stay on track`
              : `On track · ${totals.glassesLeft} more before ${endTime}`}
      </Text>
    </Pressable>
  );
}

export function TimelineCard(props: { view: TodayView; onEntry: (entry: FoodLogEntry) => void }) {
  const { profile, logs, next, slotBudgets } = props.view;
  if (!profile) return null;
  const meals = profile.schedule.meals.filter((m) => m.enabled);
  return (
    <View style={[card, { gap: 8 }]}>
      <Text style={t.title}>Today's timeline</Text>
      {meals.map((meal, idx) => {
        const entry = logs.find((l) => l.slot === meal.slot);
        const isCurrent = next?.slot === meal.slot && !next.tomorrow && !entry;
        return (
          <Pressable
            key={meal.slot}
            accessibilityRole={entry ? 'button' : 'text'}
            accessibilityLabel={
              entry
                ? `${SLOT_LABELS[meal.slot]} logged, ${entry.totalKcal} kilocalories. View entry`
                : `${SLOT_LABELS[meal.slot]} planned`
            }
            disabled={!entry}
            onPress={() => entry && props.onEntry(entry)}
            style={[styles.timelineRow, idx > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              {entry ? (
                <MealThumb
                  recipeId={entry.recipeId}
                  name={entry.items[0]?.name}
                  size={40}
                  radius={10}
                />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={[t.body, isCurrent && { fontFamily: 'Inter_500Medium' }]}>
                  {SLOT_LABELS[meal.slot]}
                  {entry ? ' ✓' : isCurrent ? ' (current)' : ''}
                </Text>
                {entry?.items[0]?.name ? (
                  <Text style={t.caption} numberOfLines={1}>
                    {entry.items[0].name}
                  </Text>
                ) : null}
              </View>
            </View>
            <Text style={t.bodySlate}>
              {entry
                ? `${entry.totalKcal} kcal`
                : isCurrent
                  ? `≈${slotBudgets[meal.slot] ?? ''} kcal`
                  : 'Planned'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function UndoToast(props: { message: string; onUndo: () => void; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(props.onDismiss, 6000);
    return () => clearTimeout(timer);
  }, [props]);
  return (
    <View style={styles.toast} accessibilityLiveRegion="polite">
      <Text style={[t.body, { color: '#FFFFFF', flex: 1 }]}>{props.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Undo"
        onPress={props.onUndo}
        style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}
      >
        <Text style={[t.labelSm, { color: c.lime }]}>Undo</Text>
      </Pressable>
    </View>
  );
}

function SheetShell(props: {
  visible: boolean;
  contextLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const bottomInset = useBottomInset();
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={styles.sheetContext}>
          <View style={styles.contextPill}>
            <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{props.contextLabel}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onClose}
            style={styles.closeCircle}
          >
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.sheet, { paddingBottom: 24 + bottomInset }]}>
          <View style={styles.sheetHandle} />
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ gap: 16, paddingBottom: 8 }}>{props.children}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ChangeMealSheet(props: {
  visible: boolean;
  view: TodayView;
  onClose: () => void;
  onChoose: (mealId: string) => void;
  onUpgrade: () => void;
  onSearch: () => void;
}) {
  const { view } = props;
  if (!view.next) return null;
  const slotLabel = SLOT_LABELS[view.next.slot].toLowerCase();
  // Spec: C5 shows the next 3 alternatives; C6 unlocks 1 of those 3.
  const unlocked = view.premium ? view.alternatives.slice(0, 3) : view.alternatives.slice(0, 1);
  const locked = view.premium ? [] : view.alternatives.slice(1, 3);
  const chips = [
    view.next.tomorrow
      ? `Tomorrow's ${slotLabel} budget`
      : `≤ ${view.totals?.kcalLeft.toLocaleString() ?? ''} kcal left`,
    view.profile?.dietStyle.replace('_', ' ') ?? 'Balanced',
    ...(view.profile?.dietPrefs.map((d) => d.replace('_', ' ')) ?? []),
    ...(view.profile?.allergens.map((a) => `No ${a}`) ?? []),
  ];
  const optionCard = (
    alt: RankedMeal & { candidate: SeedMeal },
    primary: boolean,
    lockedCard = false,
  ) => (
    <View
      key={alt.candidate.id}
      style={[styles.optionCard, lockedCard && { opacity: 0.4 }]}
      accessibilityElementsHidden={lockedCard}
    >
      <MealThumb id={alt.candidate.id} name={alt.candidate.title} size={64} radius={12} />
      <View style={{ flex: 1, gap: 2 }}>
        {alt.label ? (
          <View
            style={[
              styles.fitBadge,
              { backgroundColor: alt.label === 'Best fit' ? c.lime : c.evergreenTint },
            ]}
          >
            <Text style={t.caption}>{alt.label}</Text>
          </View>
        ) : null}
        <Text style={t.title}>{alt.candidate.title}</Text>
        <Text style={t.caption}>
          {alt.candidate.kcal} kcal · {alt.candidate.proteinG} g protein · {alt.candidate.timeMin}{' '}
          min
        </Text>
      </View>
      {!lockedCard ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Choose ${alt.candidate.title}`}
          onPress={() => props.onChoose(alt.candidate.id)}
          style={[
            styles.chooseButton,
            primary
              ? { backgroundColor: view.premium ? c.coral : c.evergreen }
              : { backgroundColor: c.surface, borderWidth: 1, borderColor: c.evergreen },
          ]}
        >
          <Text
            style={[
              t.labelSm,
              { color: primary ? (view.premium ? c.ink : '#FFFFFF') : c.evergreen },
            ]}
          >
            Choose
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
  return (
    <SheetShell
      visible={props.visible}
      contextLabel={`${view.next.tomorrow ? 'Tomorrow' : 'Today'} · ${SLOT_LABELS[view.next.slot]} swap`}
      onClose={props.onClose}
    >
      <View style={styles.rowBetween}>
        <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>
          Other {slotLabel}s that fit
        </Text>
        {!view.premium ? (
          <View
            style={[styles.fitBadge, { backgroundColor: c.lime, flexDirection: 'row', gap: 4 }]}
          >
            <Icon name="star" size={14} color={c.ink} />
            <Text style={t.labelSm}>Premium</Text>
          </View>
        ) : null}
      </View>
      {view.premium ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {chips.map((chip) => (
            <View key={chip} style={styles.constraintChip}>
              <Text style={t.caption}>{chip}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {unlocked.length === 0 && locked.length === 0 ? (
        <Text style={t.bodySlate}>
          No other meals fit your preferences for this slot yet — your current suggestion is the
          best match.
        </Text>
      ) : null}
      {unlocked.map((alt, i) => optionCard(alt, i === 0))}
      {locked.length > 0 ? (
        <View>
          <View style={{ gap: 8 }}>{locked.map((alt) => optionCard(alt, false, true))}</View>
          <View style={styles.lockOverlay} pointerEvents="none">
            <View style={styles.lockCircle}>
              <Icon name="lock" size={20} color={c.ink} />
            </View>
            <View style={styles.lockPill}>
              <Text style={t.labelSm}>More options that fit your day — Premium</Text>
            </View>
          </View>
        </View>
      ) : null}
      {!view.premium && locked.length > 0 ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try Premium free for 7 days"
            onPress={props.onUpgrade}
            style={styles.upgradeButton}
          >
            <Text style={t.labelLg}>Try Premium free for 7 days</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={props.onClose}
            style={{ minHeight: 40, justifyContent: 'center' }}
          >
            <Text style={[t.labelSm, { color: c.slate }]}>Not now</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={[styles.rowBetween, styles.sheetFooter]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search any food"
          onPress={props.onSearch}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={[t.labelSm, { color: c.evergreen }]}>Search any food</Text>
        </Pressable>
        {view.premium ? (
          <Text style={[t.labelSm, { color: c.evergreen }]}>Plan my whole day</Text>
        ) : null}
      </View>
    </SheetShell>
  );
}

export function WeighInSheet(props: {
  visible: boolean;
  view: TodayView;
  onClose: () => void;
  onSave: (kg: number) => void;
  onLater: () => void;
}) {
  const unit = props.view.profile?.weightUnit ?? 'kg';
  const initialKg =
    props.view.weighInKg ??
    props.view.lastWeighIn?.weightKg ??
    props.view.profile?.currentWeightKg ??
    80;
  const [kg, setKg] = useState(initialKg);
  useEffect(() => {
    if (props.visible) setKg(initialKg);
  }, [props.visible]);
  const display = unit === 'lb' ? kgToLb(kg) : Math.round(kg * 10) / 10;
  const step = unit === 'lb' ? 0.5 : 0.1;
  const adjust = (deltaDisplay: number) => {
    const nextDisplay = Math.round((display + deltaDisplay) * 10) / 10;
    setKg(unit === 'lb' ? lbToKg(nextDisplay) : nextDisplay);
  };
  return (
    <SheetShell visible={props.visible} contextLabel="Weigh-in" onClose={props.onClose}>
      <Text style={[t.headline, { fontSize: 22, lineHeight: 28, textAlign: 'center' }]}>
        Morning weigh-in
      </Text>
      <View style={styles.weighCard}>
        <View style={[styles.rowBetween, { width: '100%' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decrease weight"
            onPress={() => adjust(-step)}
            style={styles.stepButton}
          >
            <Icon name="minus" size={22} color={c.ink} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={t.displayNum}>{display.toFixed(1)}</Text>
            <Text style={[t.bodyLg, { color: c.slate }]}>{unit}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase weight"
            onPress={() => adjust(step)}
            style={styles.stepButton}
          >
            <Icon name="plus" size={22} color={c.ink} />
          </Pressable>
        </View>
        <View style={styles.ruler}>
          {Array.from({ length: 21 }, (_, i) => (
            <View
              key={i}
              style={[
                styles.rulerTick,
                { height: i === 10 ? 22 : i % 5 === 0 ? 16 : 10 },
                i === 10 && { backgroundColor: c.evergreen, width: 3 },
              ]}
            />
          ))}
        </View>
        <Text style={t.caption}>
          {props.view.lastWeighIn
            ? `Last: ${unit === 'lb' ? kgToLb(props.view.lastWeighIn.weightKg) : props.view.lastWeighIn.weightKg} ${unit} on ${new Date(`${props.view.lastWeighIn.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })}`
            : 'Your first weigh-in sets the trend.'}
        </Text>
      </View>
      <Text style={[t.bodySlate, { textAlign: 'center' }]}>
        Same time, before breakfast, gives the clearest trend.
      </Text>
      <View style={styles.avatarNote}>
        <Image
          source={require('../../../assets/welcome-now.png')}
          style={{ width: 48, height: 56, borderRadius: 12, backgroundColor: c.surface }}
          resizeMode="contain"
          accessibilityLabel="Your avatar"
        />
        <Text style={[t.body, { flex: 1, color: '#00382C' }]}>
          Your future body updates after you save.
        </Text>
      </View>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save weight"
          onPress={() => props.onSave(Math.round(kg * 10) / 10)}
          style={styles.upgradeButton}
        >
          <Text style={t.labelLg}>Save weight</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Weigh in later"
          onPress={props.onLater}
          style={{ minHeight: 40, justifyContent: 'center' }}
        >
          <Text style={[t.labelSm, { color: c.slate }]}>Weigh in later</Text>
        </Pressable>
      </View>
    </SheetShell>
  );
}

export function WaterDetail(props: {
  visible: boolean;
  view: TodayView;
  onClose: () => void;
  onAdd: (ml: number) => void;
  onUndoAdd: (ml: number) => void;
  onOpenReminders: () => void;
}) {
  const [lastAdded, setLastAdded] = useState<number | null>(null);
  const { view } = props;
  if (!view.totals || !view.profile) return null;
  const total = view.profile.plan.waterGlasses;
  const drunk = view.totals.glassesDrunk;
  const fraction = Math.min(1, view.waterMl / view.profile.plan.waterMl);
  const fillTop = 52 - (fraction - 0.62) * 90;
  const checkpoints = ['7a', '9a', '11a', '1p', '3p', '5p', '8p', '10p'];
  const endTime = formatTime12(
    `${String((Number(view.profile.schedule.sleep.split(':')[0]) + 23) % 24).padStart(2, '0')}:${view.profile.schedule.sleep.split(':')[1]}`,
  );
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={props.onClose}
              style={styles.backCircle}
            >
              <Icon name="arrow-left" size={22} color={c.ink} />
            </Pressable>
            <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>Water</Text>
          </View>
          <View style={[card, { alignItems: 'center', gap: 12 }]}>
            <Svg
              width={96}
              height={128}
              viewBox="0 0 100 130"
              accessibilityLabel={`Water glass ${Math.round(fraction * 100)}% full`}
            >
              <Path
                d="M18 12 L82 12 L74 118 Q73 122 69 122 L31 122 Q27 122 26 118 Z"
                fill={waterSoft}
                stroke={c.line}
                strokeWidth={3}
              />
              <Path
                d={`M23 ${Math.max(16, fillTop)} Q50 ${Math.max(10, fillTop - 6)} 77 ${Math.max(16, fillTop)} L73 116 Q72 119 69 119 L31 119 Q28 119 27 116 Z`}
                fill={c.water}
              />
            </Svg>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={t.displayNum}>
                {drunk} of {total} glasses
              </Text>
              <Text style={t.bodySlate}>
                {(view.waterMl / 1000).toFixed(2).replace(/0$/, '')} L of{' '}
                {(view.profile.plan.waterMl / 1000).toFixed(2).replace(/0$/, '')} L
              </Text>
            </View>
            <View style={styles.pacingPill}>
              <Text style={[t.body, { color: onWaterSoft, textAlign: 'center' }]}>
                {view.totals.glassesLeft === 0
                  ? 'Goal reached — nicely done.'
                  : view.pacing?.onTrack
                    ? `You're on track. ${view.totals.glassesLeft} more glasses before ${endTime}.`
                    : `${view.totals.glassesLeft} more glasses before ${endTime} to stay on track.`}
              </Text>
            </View>
          </View>
          <View style={[card, { gap: 12 }]}>
            <Text style={t.title}>Today's pacing</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {checkpoints.map((label, i) => {
                const filled = i < Math.round(fraction * checkpoints.length);
                return (
                  <View key={label} style={{ alignItems: 'center', gap: 4 }}>
                    <View
                      style={[
                        styles.pacingDot,
                        filled
                          ? { backgroundColor: c.water }
                          : {
                              backgroundColor: waterSoft,
                              borderWidth: 1,
                              borderStyle: 'dashed',
                              borderColor: c.water,
                            },
                      ]}
                    >
                      <Icon name="water" size={14} color={filled ? '#001E2C' : onWaterSoft} />
                    </View>
                    <Text style={t.caption}>{label}</Text>
                  </View>
                );
              })}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add one glass, 250 millilitres"
              onPress={() => {
                props.onAdd(250);
                setLastAdded(250);
              }}
              style={[styles.upgradeButton, { flex: 1 }]}
            >
              <Text style={t.labelLg}>+1 glass (250 ml)</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add a bottle, 500 millilitres"
              onPress={() => {
                props.onAdd(500);
                setLastAdded(500);
              }}
              style={[styles.bottleButton, { flex: 1 }]}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>+ Bottle (500 ml)</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open reminder settings"
            onPress={props.onOpenReminders}
            style={[
              card,
              { paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
            ]}
          >
            <Icon name="bell-ring-outline" size={20} color={c.evergreen} />
            <Text style={[t.body, { flex: 1 }]}>
              Smart reminders {view.profile.reminderPrefs.water ? 'on' : 'off'} · Quiet{' '}
              {formatTime12(view.profile.schedule.sleep)}–{formatTime12(view.profile.schedule.wake)}
            </Text>
            <Icon name="chevron-right" size={20} color={c.slate} />
          </Pressable>
          {lastAdded ? (
            <UndoToast
              message={`Added ${lastAdded} ml`}
              onUndo={() => {
                props.onUndoAdd(lastAdded);
                setLastAdded(null);
              }}
              onDismiss={() => setLastAdded(null)}
            />
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function EntryDetail(props: {
  entry: FoodLogEntry | null;
  isFavourite: boolean;
  onClose: () => void;
  onSave: (entry: FoodLogEntry) => void;
  onDelete: (entry: FoodLogEntry) => void;
  onToggleFavourite: (entry: FoodLogEntry) => void;
}) {
  const [draft, setDraft] = useState<FoodLogEntry | null>(null);
  useEffect(() => {
    setDraft(props.entry);
  }, [props.entry]);
  if (!props.entry || !draft) return null;
  const item = draft.items[0];
  const time = new Date(draft.createdAt).toLocaleTimeString('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const slots: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'evening_snack'];
  const cycleSlot = () => {
    const idx = slots.indexOf(draft.slot);
    setDraft({ ...draft, slot: slots[(idx + 1) % slots.length] as MealSlot });
  };
  const shiftTime = (minutes: number) => {
    const d = new Date(draft.createdAt);
    d.setMinutes(d.getMinutes() + minutes);
    setDraft({ ...draft, createdAt: d.toISOString() });
  };
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['bottom']}>
        <ScrollView>
          <MealHero
            recipeId={draft.recipeId}
            name={item?.name}
            height={224}
            style={{ borderRadius: 0 }}
          >
            <View style={styles.entryHeroButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={props.onClose}
                style={styles.heroCircle}
              >
                <Icon name="arrow-left" size={22} color={c.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save to favourites"
                accessibilityState={{ selected: props.isFavourite }}
                onPress={() => props.onToggleFavourite(draft)}
                style={styles.heroCircle}
              >
                <Icon
                  name={props.isFavourite ? 'heart' : 'heart-outline'}
                  size={22}
                  color={c.coral}
                />
              </Pressable>
            </View>
          </MealHero>
          <View style={{ padding: 20, marginTop: -20, gap: 16 }}>
            <View style={[card, { gap: 12 }]}>
              <View style={{ gap: 4 }}>
                <Text style={[t.caption, { color: c.evergreen }]}>
                  {SLOT_LABELS[draft.slot]} · {time}
                </Text>
                <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>{item?.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                  <Text style={t.displayNum}>{draft.totalKcal} kcal</Text>
                  <Text style={t.bodySlate}>
                    ({item?.kcalLow}–{item?.kcalHigh})
                  </Text>
                </View>
              </View>
              <View style={styles.macroRow}>
                {[
                  ['Protein', item?.proteinG],
                  ['Carbs', item?.carbsG],
                  ['Fat', item?.fatG],
                  ['Fibre', item?.fibreG],
                ].map(([label, grams]) => (
                  <View key={label as string} style={styles.macroCell}>
                    <Text style={t.caption}>{label}</Text>
                    <Text style={t.labelSm}>{grams} g</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={[card, { gap: 12 }]}>
              <View style={styles.rowBetween}>
                <Text style={t.title}>Portion</Text>
                <View style={styles.segmented}>
                  {(
                    [
                      ['S', 'Small'],
                      ['M', 'Medium'],
                      ['L', 'Large'],
                    ] as [Portion, string][]
                  ).map(([value, label]) => (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityLabel={`${label} portion`}
                      accessibilityState={{ selected: item?.portion === value }}
                      onPress={() => setDraft(scaleEntryPortion(draft, value))}
                      style={[
                        styles.segment,
                        item?.portion === value && { backgroundColor: c.evergreen },
                      ]}
                    >
                      <Text
                        style={[
                          t.labelSm,
                          { color: item?.portion === value ? '#FFFFFF' : c.slate },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={t.caption}>Meal</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Meal, ${SLOT_LABELS[draft.slot]}. Tap to change`}
                    onPress={cycleSlot}
                    style={styles.fieldButton}
                  >
                    <Text style={t.body}>{SLOT_LABELS[draft.slot]}</Text>
                    <Text style={t.bodySlate}>▾</Text>
                  </Pressable>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={t.caption}>Time</Text>
                  <View style={styles.fieldButton}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="30 minutes earlier"
                      onPress={() => shiftTime(-30)}
                      style={{ minWidth: 32, minHeight: 40, justifyContent: 'center' }}
                    >
                      <Icon name="minus" size={18} color={c.slate} />
                    </Pressable>
                    <Text style={t.body}>{time}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="30 minutes later"
                      onPress={() => shiftTime(30)}
                      style={{
                        minWidth: 32,
                        minHeight: 40,
                        justifyContent: 'center',
                        alignItems: 'flex-end',
                      }}
                    >
                      <Icon name="plus" size={18} color={c.slate} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save to favourites"
                onPress={() => props.onToggleFavourite(draft)}
                style={styles.favouriteButton}
              >
                <Icon name="heart" size={20} color={c.coral} />
                <Text style={t.labelLg}>
                  {props.isFavourite ? 'Saved to favourites' : 'Save to favourites'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save changes"
                onPress={() => props.onSave(draft)}
                style={styles.upgradeButton}
              >
                <Text style={t.labelLg}>Save changes</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete entry"
                onPress={() => props.onDelete(draft)}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={[t.labelSm, { color: c.slate }]}>Delete entry</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  nextMealCard: {
    backgroundColor: c.evergreen,
    borderRadius: 20,
    padding: 20,
    gap: 12,
    shadowColor: c.ink,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  badgeDark: {
    backgroundColor: 'rgba(20,32,28,0.2)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  mealAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealActionGhost: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(20,32,28,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  macroGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: 12,
  },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: c.mist, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 999 },
  waterPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    justifyContent: 'center',
  },
  glassCell: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    minHeight: 40,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.ink,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 8,
    shadowColor: c.ink,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(20,32,28,0.4)', justifyContent: 'flex-end' },
  sheetContext: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  contextPill: {
    backgroundColor: 'rgba(20,32,28,0.8)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  closeCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '88%',
    shadowColor: c.ink,
    shadowOpacity: 0.2,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: c.line,
    alignSelf: 'center',
    marginBottom: 16,
  },
  constraintChip: {
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.mist,
    padding: 12,
  },
  optionThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fitBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chooseButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  lockCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockPill: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  upgradeButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  bottleButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.evergreen,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sheetFooter: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 },
  weighCard: {
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruler: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
    height: 24,
  },
  rulerTick: { width: 2, borderRadius: 999, backgroundColor: c.line },
  avatarNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E8F8F2',
    borderWidth: 1,
    borderColor: 'rgba(31,111,92,0.2)',
    borderRadius: 20,
    padding: 12,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pacingPill: {
    width: '100%',
    backgroundColor: waterSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pacingDot: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryHero: {
    height: 224,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryHeroButtons: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroRow: {
    flexDirection: 'row',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: 12,
  },
  macroCell: {
    flex: 1,
    backgroundColor: c.mist,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    padding: 2,
  },
  segment: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    minHeight: 44,
    justifyContent: 'center',
  },
  fieldButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  favouriteButton: {
    width: '100%',
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
