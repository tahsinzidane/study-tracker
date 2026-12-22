import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import { parseTimeOfDay } from '@/lib/routineTime';
import { getPushToken, savePushToken, type DailyRoutine } from '@/storage';

/**
 * Push + local notification helpers (Block 3).
 *
 * Strategy — hybrid, local-primary:
 * - Every active routine gets a *local* DAILY scheduled notification on this
 *   device (exact, works offline, cancellable by identifier on delete).
 * - The Expo push token is also registered in Supabase `push_tokens` so the
 *   Edge Function + pg_cron sender (see `supabase/functions/`) can deliver
 *   server push — covering reinstall / second-device cases.
 *
 * Everything here is native-only and best-effort: on web, in Expo Go for
 * remote push, without an EAS projectId, or when permission is denied, the
 * helpers degrade to no-ops and the app keeps working offline.
 */

export const ROUTINE_CHANNEL_ID = 'daily-routines';
export const FOCUS_TIMER_CHANNEL_ID = 'focus-timer-ongoing';
export const FOCUS_TIMER_NOTIFICATION_ID = 'focus-timer-ongoing';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

let handlerInstalled = false;
let channelsReady = false;

/** Install the foreground handler + Android channels. Safe to call repeatedly. */
export async function initNotifications(): Promise<void> {
  if (!isNative) return;
  if (!handlerInstalled) {
    handlerInstalled = true;
    try {
      Notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          // Ongoing focus updates are silent status refreshes. Keep them in
          // the notification list without flashing a banner or playing a
          // sound on every 15-second tick (Android uses the channel's low
          // importance for this; iOS still needs the handler to allow list).
          const isFocusTimer =
            notification.request.content.data?.focusTimer === true;
          if (isFocusTimer) {
            return {
              shouldShowBanner: false,
              shouldShowList: true,
              shouldPlaySound: false,
              shouldSetBadge: false,
            };
          }
          return {
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          };
        },
      });
    } catch {
      // Handler API unavailable (e.g. Expo Go web) — defaults still present well.
    }
  }
  if (!channelsReady) {
    channelsReady = true;
    await ensureAndroidChannels();
  }
}

async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ROUTINE_CHANNEL_ID, {
      name: 'Daily routines',
      description: 'Reminders for your scheduled daily routine',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0D0D0D',
    });
  } catch {
    // Channel creation is best-effort; a fallback channel is used otherwise.
  }
  await ensureFocusTimerChannel();
}

/**
 * Low-importance, silent channel for the ongoing focus timer. Channel
 * settings such as importance are fixed by Android after first creation, so
 * this dedicated channel keeps timer updates from reusing (or mutating) the
 * routine reminders channel.
 */
async function ensureFocusTimerChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(FOCUS_TIMER_CHANNEL_ID, {
      name: 'Focus timer',
      description: 'Ongoing study timer while a focus session is running',
      importance: AndroidImportance.LOW,
      sound: null,
      enableVibrate: false,
      showBadge: false,
      lightColor: '#0D0D0D',
    });
  } catch {
    // Best-effort; the fallback channel still displays the notification.
  }
}

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

/** Current permission state without prompting. */
export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (!isNative) return 'unavailable';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'undetermined') return 'undetermined';
    return 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  return (await getNotificationPermissionState()) === 'granted';
}

async function ensurePermission(request: boolean): Promise<boolean> {
  if (!isNative) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    if (!request) return false;
    if (Platform.OS === 'android') await ensureAndroidChannels();
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Register this device's Expo push token in Supabase (`push_tokens`).
 * Returns the token, or null when unavailable/denied (local reminders are
 * unaffected). `requestPermission=false` never prompts (app-launch path);
 * the add-routine flow passes true so the prompt has user context.
 */
export async function registerPushToken(
  userId: string,
  options: { requestPermission?: boolean } = {},
): Promise<string | null> {
  if (!isNative || !Device.isDevice || !userId) return null;
  try {
    await initNotifications();
    if (!(await ensurePermission(options.requestPermission ?? false))) return null;

    const projectId =
      (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
      Constants.easConfig?.projectId;
    if (!projectId) return null; // `eas init` not run yet — see README.

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    if (!token) return null;

    if ((await getPushToken()) !== token) await savePushToken(token);
    const { error } = await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        expo_push_token: token,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' },
    );
    if (error) return null; // Table may not exist yet — local path still works.
    return token;
  } catch {
    return null;
  }
}

/** Listen for Expo token rotation and re-register automatically. */
export function watchPushTokenChanges(
  userId: string,
  onToken: (token: string) => void,
): { remove: () => void } | null {
  if (!isNative) return null;
  try {
    return Notifications.addPushTokenListener((event) => {
      const token = event.data;
      void savePushToken(token);
      onToken(token);
      void supabase
        .from('push_tokens')
        .upsert(
          {
            user_id: userId,
            expo_push_token: token,
            platform: Platform.OS,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'expo_push_token' },
        )
        .then(() => undefined);
    });
  } catch {
    return null;
  }
}

/** Schedule (or reschedule) the local DAILY reminder for one routine. */
export async function scheduleRoutineNotification(
  routine: DailyRoutine,
  options: { requestPermission?: boolean; reminderEnabled?: boolean } = {},
): Promise<string | null> {
  const reminderEnabled = options.reminderEnabled ?? routine.reminder_enabled ?? true;
  if (!isNative || !routine.isActive || !reminderEnabled) return null;
  const parsed = parseTimeOfDay(routine.timeOfDay);
  if (!parsed) return null;
  try {
    await initNotifications();
    if (!(await ensurePermission(options.requestPermission ?? false))) return null;
    if (routine.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(routine.notificationId).catch(
        () => undefined,
      );
    }
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: routine.title,
        body: `Scheduled for ${formatBodyTime(routine.timeOfDay)}`,
        data: { routineId: routine.id, url: '/(tabs)/todos' },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: parsed.hour,
        minute: parsed.minute,
        ...(Platform.OS === 'android' ? { channelId: ROUTINE_CHANNEL_ID } : {}),
      },
    });
    return identifier;
  } catch {
    return null;
  }
}

/** Cancel a routine's local reminder (called on delete). Best-effort. */
export async function cancelRoutineNotification(
  routine: Pick<DailyRoutine, 'notificationId'>,
): Promise<void> {
  if (!isNative || !routine.notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(routine.notificationId);
    await Notifications.dismissNotificationAsync(routine.notificationId).catch(() => undefined);
  } catch {
    // Already fired/cancelled — nothing left to do.
  }
}

/**
 * Heal local schedules after launch/sync: schedule any active routine that
 * isn't currently scheduled, and drop schedules for routines that no longer
 * exist. Returns routines with fresh `notificationId`s filled in.
 */
export async function reconcileRoutineNotifications(
  routines: DailyRoutine[],
): Promise<DailyRoutine[]> {
  if (!isNative) return routines;
  try {
    await initNotifications();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledForRoutine = new Map<string, string>();
    for (const request of scheduled) {
      const routineId = request.content.data?.routineId;
      if (typeof routineId === 'string') scheduledForRoutine.set(routineId, request.identifier);
    }

    const activeIds = new Set(routines.filter((r) => r.isActive && r.reminder_enabled !== false).map((r) => r.id));
    for (const [routineId, identifier] of scheduledForRoutine) {
      if (!activeIds.has(routineId)) {
        await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
      }
    }

    const next: DailyRoutine[] = [];
    for (const routine of routines) {
      if (!routine.isActive || routine.reminder_enabled === false) {
        next.push(routine.notificationId ? { ...routine, notificationId: null } : routine);
        continue;
      }
      const existing = scheduledForRoutine.get(routine.id);
      if (existing) {
        next.push(routine.notificationId === existing ? routine : { ...routine, notificationId: existing });
        continue;
      }
      const identifier = await scheduleRoutineNotification(routine);
      next.push(identifier ? { ...routine, notificationId: identifier } : routine);
    }
    return next;
  } catch {
    return routines;
  }
}

/* ----------------------- Ongoing focus timer ----------------------- */

export type FocusTimerNotificationInput = {
  /** Displayed subject name; falls back to "Study". */
  subjectName?: string | null;
  elapsedSec: number;
};

/**
 * All focus-notification writes run through one promise chain so an older
 * "show" cannot finish after a newer "dismiss" and resurrect the notification
 * (for example when the user pauses immediately after starting).
 */
let focusNotificationQueue: Promise<void> = Promise.resolve();

function enqueueFocusNotificationWrite(task: () => Promise<void>): Promise<void> {
  const next = focusNotificationQueue.then(task, task).catch(() => undefined);
  focusNotificationQueue = next;
  return next;
}

/** `MM:SS` under an hour, `HH:MM:SS` from one hour onward. */
export function formatFocusNotificationDuration(totalSec: number): string {
  const seconds = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(secs)}`
    : `${pad(minutes)}:${pad(secs)}`;
}

/**
 * Ask for notification permission only from an explicit Start tap. Returns
 * true when posting is allowed; denied/unavailable states resolve false and
 * never throw into the timer flow.
 */
export async function requestFocusTimerNotificationPermission(): Promise<boolean> {
  if (!isNative) return false;
  try {
    await initNotifications();
    return await ensurePermission(true);
  } catch {
    return false;
  }
}

/**
 * Show or refresh the single ongoing focus notification while the timer is
 * running. Uses Android's sticky/ongoing flag and a low-importance silent
 * channel. Permission-denied/offline/native errors are swallowed so the timer
 * itself never depends on notifications.
 *
 * Note: pause/finish/reset dismiss this notification by default — it is kept
 * only while `TimerState.running === true`. Re-posting with the same
 * identifier replaces the existing notification instead of stacking.
 */
export function showFocusTimerNotification({
  subjectName,
  elapsedSec,
}: FocusTimerNotificationInput): Promise<void> {
  return enqueueFocusNotificationWrite(async () => {
    if (!isNative) return;
    try {
      await initNotifications();
      if (!(await ensurePermission(false))) return;

      const duration = formatFocusNotificationDuration(elapsedSec);
      const subject = subjectName?.trim() || 'Study';
      const content: Notifications.NotificationContentInput = {
        title: `Focusing on ${subject}`,
        body: duration,
        data: { focusTimer: true, url: '/(tabs)' },
        sound: false,
        // Android-only sticky/non-dismissible-while-running properties.
        sticky: true,
        autoDismiss: false,
        color: '#0D0D0D',
        priority: Notifications.AndroidNotificationPriority.LOW,
      };

      if (Platform.OS === 'android') {
        await Notifications.scheduleNotificationAsync({
          identifier: FOCUS_TIMER_NOTIFICATION_ID,
          content,
          // A channel-only trigger presents immediately on the dedicated
          // channel (unlike `null`, which uses the fallback/default channel).
          trigger: { channelId: FOCUS_TIMER_CHANNEL_ID },
        });
        return;
      }

      // iOS ignores sticky/autoDismiss. Replace the delivered copy so repeated
      // refreshes do not accumulate entries in Notification Center.
      await Notifications.dismissNotificationAsync(FOCUS_TIMER_NOTIFICATION_ID).catch(
        () => undefined,
      );
      await Notifications.scheduleNotificationAsync({
        identifier: FOCUS_TIMER_NOTIFICATION_ID,
        content,
        trigger: null,
      });
    } catch {
      // Permission revoked, native module unavailable, etc. — timer keeps going.
    }
  });
}

/** Remove the ongoing focus notification (stop/pause/finish/reset/sign-out). */
export function dismissFocusTimerNotification(): Promise<void> {
  return enqueueFocusNotificationWrite(async () => {
    if (!isNative) return;
    try {
      await Notifications.cancelScheduledNotificationAsync(FOCUS_TIMER_NOTIFICATION_ID).catch(
        () => undefined,
      );
      await Notifications.dismissNotificationAsync(FOCUS_TIMER_NOTIFICATION_ID).catch(
        () => undefined,
      );
    } catch {
      // Already gone or notifications unavailable — nothing left to do.
    }
  });
}

function formatBodyTime(timeOfDay: string): string {
  const parsed = parseTimeOfDay(timeOfDay);
  if (!parsed) return timeOfDay;
  const hours12 = parsed.hour % 12 === 0 ? 12 : parsed.hour % 12;
  return `${String(hours12).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')} ${
    parsed.hour < 12 ? 'AM' : 'PM'
  }`;
}
