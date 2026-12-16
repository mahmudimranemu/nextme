import {
  ALLERGEN_DISCLAIMER,
  SLOT_LABELS,
  type MealSlot,
  type RankedMenuDish,
} from '@shapeward/domain';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, t } from '../onboarding/stitch';
import { MealThumb } from '../meals/mealImages';
import { c, card, limeSoft, onOverSoft, overSoft } from '../today/components';

// E2 menu scan results: top 3 picks, moderation (collapsed), not-today with
// friendly swap, mandatory allergen disclaimer. Nothing labelled "safe".

function DishCard(props: {
  dish: RankedMenuDish;
  rank?: number;
  muted?: boolean;
  onLog: (dish: RankedMenuDish) => void;
}) {
  const { dish } = props;
  return (
    <View style={[card, props.muted && { opacity: 0.75 }, { gap: 6 }]}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View>
          <MealThumb name={dish.name} size={56} radius={12} />
          {props.rank ? (
            <View style={[styles.rankBadge, { position: 'absolute', top: -6, left: -6 }]}>
              <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{props.rank}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={t.body}>{dish.name}</Text>
          <Text style={t.caption}>
            ≈{dish.kcalLow}–{dish.kcalHigh} kcal · {Math.round(dish.proteinG)} g protein
          </Text>
        </View>
        {dish.label ? (
          <View style={styles.fitBadge}>
            <Text style={[t.labelSm, { color: c.evergreen }]}>{dish.label}</Text>
          </View>
        ) : null}
      </View>
      {dish.allergenWarning.length > 0 ? (
        <View style={styles.allergenRow}>
          <Icon name="alert-outline" size={16} color={onOverSoft} />
          <Text style={[t.caption, { color: onOverSoft, flex: 1 }]}>
            May contain {dish.allergenWarning.join(', ')} — check with staff.
          </Text>
        </View>
      ) : null}
      {dish.tips[0] ? <Text style={t.bodySlate}>{dish.tips[0]}</Text> : null}
      {dish.swapFor ? (
        <Text style={[t.caption, { color: c.evergreen }]}>
          Friendly swap: {dish.swapFor}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Log ${dish.name}`}
        onPress={() => props.onLog(dish)}
        style={styles.logButton}
      >
        <Text style={t.labelSm}>Log this</Text>
      </Pressable>
    </View>
  );
}

export function MenuResults(props: {
  visible: boolean;
  dishes: RankedMenuDish[];
  slot: MealSlot;
  remainingKcal: number;
  dietPrefs: string[];
  allergens: string[];
  onClose: () => void;
  onLog: (dish: RankedMenuDish) => void;
}) {
  const [moderationOpen, setModerationOpen] = useState(false);
  const top = props.dishes.filter((d) => d.section === 'top');
  const moderation = props.dishes.filter((d) => d.section === 'moderation');
  const notToday = props.dishes.filter((d) => d.section === 'notToday');
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={props.onClose}
            style={styles.backCircle}
          >
            <Icon name="arrow-left" size={20} color={c.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>
              Best picks for you
            </Text>
            <Text style={t.caption}>{SLOT_LABELS[props.slot]} · menu scan</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 32 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <View style={styles.chip}>
              <Text style={t.labelSm}>{props.remainingKcal} kcal left</Text>
            </View>
            {props.dietPrefs.map((pref) => (
              <View key={pref} style={styles.chip}>
                <Text style={t.labelSm}>
                  {pref.charAt(0).toUpperCase() + pref.slice(1).replace('_', ' ')}
                </Text>
              </View>
            ))}
            {props.allergens.map((a) => (
              <View key={a} style={styles.chip}>
                <Text style={t.labelSm}>No {a}</Text>
              </View>
            ))}
          </View>
          {top.map((dish, i) => (
            <DishCard key={dish.name} dish={dish} rank={i + 1} onLog={props.onLog} />
          ))}
          {moderation.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enjoy in moderation"
                accessibilityState={{ expanded: moderationOpen }}
                onPress={() => setModerationOpen((v) => !v)}
                style={styles.sectionHeader}
              >
                <Text style={[t.labelLg, { color: onOverSoft, flex: 1 }]}>
                  Enjoy in moderation
                </Text>
                <Icon
                  name={moderationOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={onOverSoft}
                />
              </Pressable>
              {moderationOpen
                ? moderation.map((dish) => (
                    <DishCard key={dish.name} dish={dish} onLog={props.onLog} />
                  ))
                : null}
            </View>
          ) : null}
          {notToday.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={t.title}>Not a great fit today</Text>
              {notToday.map((dish) => (
                <DishCard key={dish.name} dish={dish} muted onLog={props.onLog} />
              ))}
            </View>
          ) : null}
          <Text style={t.caption}>Calories are estimates shown as ranges.</Text>
          <Text style={[t.caption, { fontWeight: '600' }]}>{ALLERGEN_DISCLAIMER}</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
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
  chip: {
    backgroundColor: limeSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: c.evergreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fitBadge: {
    backgroundColor: c.evergreenTint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  allergenRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: overSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  logButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: c.coral,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: overSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
  },
});
