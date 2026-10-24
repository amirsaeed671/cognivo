import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Streak-at-risk reminders (PRD §6.3), done with local notifications so no
 * push server is needed: we keep the next week of evening reminders
 * scheduled, and drop today's as soon as the challenge is completed.
 */

const DEFAULT_REMINDER = { hour: 20, minute: 0 }; // 8pm local
const REMINDER_TIME_KEY = "reminder-time";
const DAYS_AHEAD = 7;
const CHANNEL_ID = "streak-reminders";
const OPT_OUT_KEY = "reminders-opted-out";

// Since SDK 53, merely importing expo-notifications inside Expo Go on
// Android throws, so the module is loaded lazily and skipped there.
// Reminders work in development/production builds and in Expo Go on iOS.
const inExpoGoAndroid =
  Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const remindersSupported = (Platform.OS === "ios" || Platform.OS === "android") && !inExpoGoAndroid;

type NotificationsModule = typeof import("expo-notifications");
let loaded: Promise<NotificationsModule | null> | null = null;

function loadNotifications(): Promise<NotificationsModule | null> {
  if (!remindersSupported) return Promise.resolve(null);
  loaded ??= import("expo-notifications").then((Notifications) => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    return Notifications;
  });
  return loaded;
}

/** Registers the foreground handler early. Safe to call anywhere. */
export function initNotifications() {
  loadNotifications().catch(() => {});
}

/** Asks for permission (once). Returns whether reminders can be shown. */
export async function enableReminders(): Promise<boolean> {
  const Notifications = await loadNotifications();
  if (!Notifications) return false;
  if (Platform.OS === "android") {
    // Android 13+ won't show the permission prompt until a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Streak reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await AsyncStorage.setItem(OPT_OUT_KEY, "0").catch(() => {});
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  if (!existing.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/** True when permission is granted and the player hasn't switched reminders off in Profile. */
export async function remindersEnabled(): Promise<boolean> {
  const Notifications = await loadNotifications();
  if (!Notifications) return false;
  const optedOut = (await AsyncStorage.getItem(OPT_OUT_KEY).catch(() => null)) === "1";
  return !optedOut && (await Notifications.getPermissionsAsync()).granted;
}

export type ReminderTime = { hour: number; minute: number };

/** Times offered in the Profile picker. */
export const REMINDER_PRESETS: ReminderTime[] = [
  { hour: 7, minute: 30 },
  { hour: 9, minute: 0 },
  { hour: 12, minute: 30 },
  { hour: 17, minute: 30 },
  { hour: 20, minute: 0 },
  { hour: 21, minute: 30 },
];

export function formatReminderTime({ hour, minute }: ReminderTime): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export async function getReminderTime(): Promise<ReminderTime> {
  try {
    const raw = await AsyncStorage.getItem(REMINDER_TIME_KEY);
    if (raw) {
      const [hour, minute] = raw.split(":").map(Number);
      if (hour >= 0 && hour < 24 && minute >= 0 && minute < 60) return { hour, minute };
    }
  } catch {}
  return DEFAULT_REMINDER;
}

export async function setReminderTime(time: ReminderTime): Promise<void> {
  await AsyncStorage.setItem(REMINDER_TIME_KEY, `${time.hour}:${time.minute}`).catch(() => {});
}

/**
 * Picks the reminder moment for one UTC challenge day: the player's chosen
 * local time if it falls inside the day's window (with 30 min to spare),
 * otherwise two hours before the UTC reset — so players far from UTC aren't
 * reminded after the challenge has already rolled over.
 */
function reminderTimeFor(dayStartUtc: number, time: ReminderTime): Date {
  const dayEndUtc = dayStartUtc + 86_400_000;
  const localStart = new Date(dayStartUtc);
  for (let offset = 0; offset <= 1; offset++) {
    const candidate = new Date(
      localStart.getFullYear(),
      localStart.getMonth(),
      localStart.getDate() + offset,
      time.hour,
      time.minute
    );
    const t = candidate.getTime();
    if (t >= dayStartUtc && t <= dayEndUtc - 30 * 60_000) return candidate;
  }
  return new Date(dayEndUtc - 2 * 3_600_000);
}

/** Re-schedules the next week of reminders. Safe to call on every app open. */
export async function scheduleStreakReminders(opts: {
  completedToday: boolean;
  streak: number;
  freezes?: number;
}) {
  if (!(await remindersEnabled())) return;
  const Notifications = (await loadNotifications())!;
  const time = await getReminderTime();

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const todayStartUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  let first = true;
  for (let day = 0; day < DAYS_AHEAD; day++) {
    if (day === 0 && opts.completedToday) continue;
    const date = reminderTimeFor(todayStartUtc + day * 86_400_000, time);
    if (date.getTime() <= now.getTime()) continue;

    // Only the first upcoming reminder knows the real streak; later ones are
    // generic since the streak may have changed by then.
    const withStreak = first && opts.streak > 0;
    first = false;
    const freezeNote = opts.freezes ? ` (${opts.freezes} 🧊 freeze${opts.freezes > 1 ? "s" : ""} banked)` : "";
    await Notifications.scheduleNotificationAsync({
      content: {
        title: withStreak ? `🔥 ${opts.streak}-day streak — keep it going` : "Today's challenge is waiting 🧠",
        body: withStreak
          ? `Two minutes of real thinking keeps your streak alive${freezeNote}.`
          : "Swap a scroll for a few minutes of real thinking.",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  }
}

export async function disableReminders() {
  const Notifications = await loadNotifications();
  if (!Notifications) return;
  await AsyncStorage.setItem(OPT_OUT_KEY, "1").catch(() => {});
  await Notifications.cancelAllScheduledNotificationsAsync();
}
