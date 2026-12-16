import type { PlannedReminder } from '@shapeward/domain';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Local reminders only (spec §11.2) — no push server in M3.
// Expo Go caveat: local scheduled notifications work in Expo Go on Android,
// but from SDK 53+ remote push does not; a development build is required
// before release for full notification behaviour (documented in
// docs/OPEN-DECISIONS.md). All calls are guarded so Expo Go/web never crash.

let handlerSet = false;

export function configureNotificationHandler(): void {
  if (handlerSet) return;
  handlerSet = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Expo Go / web: notifications unavailable, app still works.
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

export async function notificationPermissionGranted(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

const CHANNELS: { id: string; name: string }[] = [
  { id: 'meals', name: 'Meal reminders' },
  { id: 'water', name: 'Water nudges' },
  { id: 'weighin', name: 'Weigh-in' },
  { id: 'streak', name: 'Streak' },
  { id: 'progress', name: 'Progress' },
  { id: 'account', name: 'Account' },
];

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const ch of CHANNELS) {
    await Notifications.setNotificationChannelAsync(ch.id, {
      name: ch.name,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/**
 * Single rescheduleAll() (spec §11.2): cancel every Shapeward-scheduled
 * notification and schedule the fresh domain plan. Trigger dates are
 * computed in device-local time; profile time zone drives the plan inputs.
 */
export async function rescheduleAll(plan: PlannedReminder[]): Promise<number> {
  try {
    if (!(await notificationPermissionGranted())) return 0;
    await ensureChannels();
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      existing
        .filter(
          (n) =>
            n.identifier.startsWith('shapeward-') || n.identifier.startsWith('nextme-'),
        )
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
    let scheduled = 0;
    for (const reminder of plan) {
      const when = new Date();
      when.setDate(when.getDate() + reminder.dayOffset);
      when.setHours(reminder.hour, reminder.minute, 0, 0);
      if (when.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: {
          title: reminder.title,
          body: reminder.body,
          data: { channel: reminder.channel },
          ...(Platform.OS === 'android' ? { channelId: reminder.channel } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: when,
        },
      });
      scheduled += 1;
    }
    return scheduled;
  } catch {
    return 0;
  }
}
