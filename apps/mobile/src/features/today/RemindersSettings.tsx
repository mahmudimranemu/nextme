import {
  addMinutes,
  formatTime12,
  SLOT_LABELS,
  type MealSlot,
  type ReminderPrefs,
} from '@shapeward/domain';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ensureNotificationPermission,
  notificationPermissionGranted,
} from '../../lib/reminders';
import { Icon, t } from '../onboarding/stitch';
import { c, card } from './components';
import type { ProfileView, TodayView } from './useToday';

// I2 Reminders settings: meal toggles/times, smart water, weigh-in days,
// streak, quiet hours. Saves to profile + reschedules via useToday.

export function RemindersSettings(props: {
  visible: boolean;
  view: TodayView;
  onClose: () => void;
}) {
  const profile = props.view.profile;
  const [prefs, setPrefs] = useState<ReminderPrefs | null>(null);
  const [schedule, setSchedule] = useState<ProfileView['schedule'] | null>(null);
  const [permission, setPermission] = useState<boolean | null>(null);

  useEffect(() => {
    if (props.visible && profile) {
      setPrefs({ ...profile.reminderPrefs, mealSlots: { ...profile.reminderPrefs.mealSlots } });
      setSchedule(JSON.parse(JSON.stringify(profile.schedule)) as ProfileView['schedule']);
      void notificationPermissionGranted().then(setPermission);
    }
  }, [props.visible]);

  if (!profile || !prefs || !schedule) return null;

  const save = (nextPrefs: ReminderPrefs, nextSchedule: ProfileView['schedule']) => {
    setPrefs(nextPrefs);
    setSchedule(nextSchedule);
    props.view.actions.saveReminderSettings(nextPrefs, nextSchedule);
  };

  const toggleMeal = (slot: MealSlot, value: boolean) => {
    save(
      { ...prefs, mealSlots: { ...prefs.mealSlots, [slot]: value } },
      schedule,
    );
  };
  const shiftMealTime = (slot: MealSlot, delta: number) => {
    const next = {
      ...schedule,
      meals: schedule.meals.map((m) =>
        m.slot === slot ? { ...m, time: addMinutes(m.time, delta) } : m,
      ),
    };
    save(prefs, next);
  };
  const weighDays = prefs.weighInDays ?? [1, 4];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const section = (title: string, children: React.ReactNode) => (
    <View style={{ gap: 8 }}>
      <Text style={t.title}>{title}</Text>
      <View style={[card, { padding: 0, overflow: 'hidden' }]}>{children}</View>
    </View>
  );
  const row = (
    key: string,
    label: string,
    sub: string,
    value: boolean,
    onChange: (v: boolean) => void,
    extra?: React.ReactNode,
    first = false,
  ) => (
    <View
      key={key}
      style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: c.line }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={t.labelLg}>{label}</Text>
        <Text style={t.caption}>{sub}</Text>
        {extra}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.line, true: c.evergreen }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
  const timeStepper = (label: string, time: string, onShift: (d: number) => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} 30 minutes earlier`}
        onPress={() => onShift(-30)}
        style={styles.step}
      >
        <Icon name="minus" size={16} color={c.slate} />
      </Pressable>
      <Text style={[t.caption, { minWidth: 64, textAlign: 'center' }]}>
        {formatTime12(time)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} 30 minutes later`}
        onPress={() => onShift(30)}
        style={styles.step}
      >
        <Icon name="plus" size={16} color={c.slate} />
      </Pressable>
    </View>
  );

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to Profile"
              onPress={props.onClose}
              style={styles.backCircle}
            >
              <Icon name="arrow-left" size={20} color={c.ink} />
            </Pressable>
            <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>Reminders</Text>
          </View>

          {permission === false ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Turn on notifications"
              onPress={() => void ensureNotificationPermission().then(setPermission)}
              style={[card, { backgroundColor: '#EEFFBF', borderColor: c.lime, gap: 4 }]}
            >
              <Text style={t.labelLg}>Notifications are off</Text>
              <Text style={t.bodySlate}>
                Tap to allow Shapeward to send meal, water and streak reminders on this
                device.
              </Text>
            </Pressable>
          ) : null}

          {section(
            'Meals',
            <>
              {row('all-meals', 'Meal reminders', 'At each meal time below', prefs.meals, (v) =>
                save({ ...prefs, meals: v }, schedule),
              undefined, true)}
              {schedule.meals
                .filter((m) => m.enabled)
                .map((meal) =>
                  row(
                    meal.slot,
                    SLOT_LABELS[meal.slot],
                    formatTime12(meal.time),
                    prefs.mealSlots?.[meal.slot] !== false,
                    (v) => toggleMeal(meal.slot, v),
                    timeStepper(SLOT_LABELS[meal.slot], meal.time, (d) =>
                      shiftMealTime(meal.slot, d),
                    ),
                  ),
                )}
            </>,
          )}

          {section(
            'Water',
            row(
              'water',
              'Smart water pacing',
              "We only nudge you if you're behind.",
              prefs.water,
              (v) => save({ ...prefs, water: v }, schedule),
              undefined,
              true,
            ),
          )}

          {section(
            'Weigh-in',
            <>
              {row(
                'weighin',
                'Morning weigh-in',
                `${weighDays.map((d) => dayNames[d]).join(' and ')} · ${formatTime12(prefs.weighInTime ?? '07:15')}`,
                prefs.weighIn,
                (v) => save({ ...prefs, weighIn: v }, schedule),
                <>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    {dayNames.map((name, idx) => {
                      const selected = weighDays.includes(idx);
                      return (
                        <Pressable
                          key={name}
                          accessibilityRole="button"
                          accessibilityLabel={`Weigh-in on ${name}`}
                          accessibilityState={{ selected }}
                          onPress={() => {
                            const next = selected
                              ? weighDays.filter((d) => d !== idx)
                              : [...weighDays, idx].sort();
                            if (next.length > 0) save({ ...prefs, weighInDays: next }, schedule);
                          }}
                          style={[
                            styles.dayChip,
                            selected && { backgroundColor: c.evergreen, borderColor: c.evergreen },
                          ]}
                        >
                          <Text style={[t.labelSm, { color: selected ? '#FFFFFF' : c.ink }]}>
                            {name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {timeStepper('Weigh-in time', prefs.weighInTime ?? '07:15', (d) =>
                    save(
                      { ...prefs, weighInTime: addMinutes(prefs.weighInTime ?? '07:15', d) },
                      schedule,
                    ),
                  )}
                </>,
                true,
              )}
            </>,
          )}

          {section(
            'Streak',
            row(
              'streak',
              'Evening streak reminder',
              formatTime12(prefs.streakTime ?? '21:00'),
              prefs.streak,
              (v) => save({ ...prefs, streak: v }, schedule),
              timeStepper('Streak reminder time', prefs.streakTime ?? '21:00', (d) =>
                save(
                  { ...prefs, streakTime: addMinutes(prefs.streakTime ?? '21:00', d) },
                  schedule,
                ),
              ),
              true,
            ),
          )}

          {section(
            'Quiet hours',
            <View style={[styles.row, { gap: 12 }]}>
              <Icon name="moon-waning-crescent" size={20} color={c.evergreen} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={t.body}>
                  {formatTime12(schedule.sleep)} – {formatTime12(schedule.wake)}
                </Text>
                <Text style={t.caption}>No reminders between sleep and wake.</Text>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <View>
                    <Text style={t.caption}>Sleep</Text>
                    {timeStepper('Sleep time', schedule.sleep, (d) =>
                      save(prefs, { ...schedule, sleep: addMinutes(schedule.sleep, d) }),
                    )}
                  </View>
                  <View>
                    <Text style={t.caption}>Wake</Text>
                    {timeStepper('Wake time', schedule.wake, (d) =>
                      save(prefs, { ...schedule, wake: addMinutes(schedule.wake, d) }),
                    )}
                  </View>
                </View>
              </View>
            </View>,
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  step: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: 12,
    minHeight: 40,
    justifyContent: 'center',
  },
});
