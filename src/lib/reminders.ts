import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Event } from '@/lib/api';

const REMINDER_MAP_KEY = 'agenda-ia.reminder-notifications';
const CHANNEL_ID = 'agenda-ia-reminders';

let handlerConfigured = false;

/** Call once at app startup: sets the foreground handler and the Android channel. */
export function configureNotifications(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false
    })
  });

  void Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Rappels d’événements',
    importance: AndroidImportance.HIGH
  });
}

export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function readReminderMap(): Promise<Record<string, string>> {
  const raw = await AsyncStorage.getItem(REMINDER_MAP_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

async function writeReminderMap(map: Record<string, string>): Promise<void> {
  await AsyncStorage.setItem(REMINDER_MAP_KEY, JSON.stringify(map));
}

/** Cancels any reminder already scheduled for this event, if one exists. */
export async function cancelReminder(eventId: Event['id']): Promise<void> {
  if (Platform.OS === 'web') return;
  const map = await readReminderMap();
  const key = String(eventId);
  const notificationId = map[key];
  if (!notificationId) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => undefined);
  delete map[key];
  await writeReminderMap(map);
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  const map = await readReminderMap();
  for (const eventId of Object.keys(map)) {
    await cancelReminder(eventId);
  }
}

/**
 * Schedules a local reminder `delaiMinutes` before the event start. Does
 * nothing (and clears any previous reminder) if the trigger would be in the
 * past or notifications are disabled by the user's preferences.
 */
export async function scheduleReminder(event: Event, delaiMinutes: number): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelReminder(event.id);

  const triggerDate = new Date(new Date(event.dateDebut).getTime() - delaiMinutes * 60_000);
  if (triggerDate.getTime() <= Date.now()) return;

  const granted = await requestReminderPermission();
  if (!granted) return;

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: event.titre,
      body: event.lieu
        ? `Dans ${delaiMinutes} min · ${event.lieu}`
        : `Dans ${delaiMinutes} minutes`,
      data: { eventId: String(event.id) }
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: CHANNEL_ID
    }
  });

  const map = await readReminderMap();
  map[String(event.id)] = notificationId;
  await writeReminderMap(map);
}

/** Re-schedules reminders for every event, e.g. after startup or a timezone/preference change (BNF11). */
export async function rescheduleAllReminders(events: Event[], delaiMinutes: number): Promise<void> {
  if (Platform.OS === 'web') return;
  await Promise.all(events.map((event) => scheduleReminder(event, delaiMinutes)));
}
