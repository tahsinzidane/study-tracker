import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  dismissFocusTimerNotification,
  requestFocusTimerNotificationPermission,
  showFocusTimerNotification,
} from '@/lib/notifications';

/** Refresh cadence while the app is foregrounded. */
const REFRESH_EVERY_SEC = 15;

type UseFocusNotificationOptions = {
  /** True once both the persisted timer and the subject list are loaded. */
  ready: boolean;
  running: boolean;
  elapsedSec: number;
  subjectName: string | null | undefined;
};

type UseFocusNotification = {
  /**
   * Call from the explicit Start action only. Requests notification permission
   * on first use, then posts the current running state once granted.
   */
  promptOnStart: () => void;
};

/**
 * Keeps the Android ongoing focus notification in sync with `useFocusTimer`.
 *
 * Policy: the notification exists only while `running === true`. Pause,
 * finish, reset, and cold-start stale records dismiss it. While running, the
 * text refreshes immediately on start/resume/subject changes, every
 * `REFRESH_EVERY_SEC` foregrounded seconds, once when backgrounding, and on
 * every return to the foreground. All native calls are serialized and
 * best-effort in `@/lib/notifications`, so failures never affect the timer.
 */
export function useFocusNotification({
  ready,
  running,
  elapsedSec,
  subjectName,
}: UseFocusNotificationOptions): UseFocusNotification {
  const latestRef = useRef({ ready, running, elapsedSec, subjectName });
  const lastKeyRef = useRef<string | null>(null);
  const forceRefreshRef = useRef(false);
  const [foregroundTick, setForegroundTick] = useState(0);

  // Keep an always-current snapshot for AppState/permission callbacks.
  useEffect(() => {
    latestRef.current = { ready, running, elapsedSec, subjectName };
  }, [ready, running, elapsedSec, subjectName]);

  // Lifecycle sync + throttled live text updates.
  useEffect(() => {
    if (!ready) return;

    const name = subjectName?.trim() || 'Study';
    const key = running
      ? `${name}|${Math.floor(elapsedSec / REFRESH_EVERY_SEC)}`
      : 'stopped';
    const forced = forceRefreshRef.current;
    if (!forced && lastKeyRef.current === key) return;

    lastKeyRef.current = key;
    forceRefreshRef.current = false;

    if (running) {
      void showFocusTimerNotification({ subjectName: name, elapsedSec });
    } else {
      void dismissFocusTimerNotification();
    }
  }, [ready, running, elapsedSec, subjectName, foregroundTick]);

  // Foreground reconciliation: there is no "notification dismissed" event, so
  // re-upsert on every return to the app (also recovers after a swipe/OEM
  // clear). Backgrounding writes one final duration before JS timers suspend.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        forceRefreshRef.current = true;
        setForegroundTick((tick) => tick + 1);
        return;
      }
      if (next === 'background') {
        const snapshot = latestRef.current;
        if (snapshot.ready && snapshot.running) {
          void showFocusTimerNotification({
            subjectName: snapshot.subjectName,
            elapsedSec: snapshot.elapsedSec,
          });
        }
      }
    });
    return () => subscription.remove();
  }, []);

  const promptOnStart = useCallback(() => {
    void (async () => {
      const granted = await requestFocusTimerNotificationPermission();
      if (!granted) return;
      const snapshot = latestRef.current;
      if (snapshot.ready && snapshot.running) {
        void showFocusTimerNotification({
          subjectName: snapshot.subjectName,
          elapsedSec: snapshot.elapsedSec,
        });
      }
    })();
  }, []);

  return { promptOnStart };
}
