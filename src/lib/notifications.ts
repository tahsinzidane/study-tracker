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

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

let handlerInstalled = false;

/** Install the foreground handler + Android channel. Safe to call repeatedly. */
export async function initNotifications(): Promise<void> {
  if (!isNative || handlerInstalled) return;
  handlerInstalled = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Handler API unavailable (e.g. Expo Go web) — defaults still present well.
  }
  await ensureAndroidChannel();
}

async function ensureAndroidChannel(): Promise<void> {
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
    if (Platform.OS === 'android') await ensureAndroidChannel();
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

function formatBodyTime(timeOfDay: string): string {
  const parsed = parseTimeOfDay(timeOfDay);
  if (!parsed) return timeOfDay;
  const hours12 = parsed.hour % 12 === 0 ? 12 : parsed.hour % 12;
  return `${String(hours12).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')} ${
    parsed.hour < 12 ? 'AM' : 'PM'
  }`;
}
