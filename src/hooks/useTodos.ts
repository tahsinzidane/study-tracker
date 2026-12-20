import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import {
  cancelRoutineNotification,
  getNotificationPermissionState,
  initNotifications,
  reconcileRoutineNotifications,
  registerPushToken,
  scheduleRoutineNotification,
  watchPushTokenChanges,
} from '@/lib/notifications';
import { getDeviceTimezone, getNextRoutineId, sortRoutines } from '@/lib/routineTime';
import { flushOutbox, queueOp, syncFromRemote } from '@/lib/todoSync';
import {
  getOutbox,
  getRoutines,
  getTasks,
  makeUuid,
  saveRoutines,
  saveTasks,
  type DailyRoutine,
  type Task,
} from '@/storage';

export type UseTodos = {
  loading: boolean;
  tasks: Task[];
  routines: DailyRoutine[];
  /** True while server mutations are still queued in the outbox. */
  syncPending: boolean;
  /** Notifications denied/unavailable — routine reminders can't fire locally. */
  notificationsBlocked: boolean;
  /** Id of the next upcoming routine (wraps to tomorrow's first). */
  nextRoutineId: string | null;
  remainingCount: number;
  addTask: (title: string) => Promise<Task | null>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addRoutine: (input: { title: string; timeOfDay: string; reminder_enabled?: boolean }) => Promise<DailyRoutine | null>;
  editRoutine: (id: string, input: { title?: string; timeOfDay?: string; reminder_enabled?: boolean }) => Promise<DailyRoutine | null>;
  deleteRoutine: (id: string) => Promise<void>;
};

/**
 * Single source of truth for Todos + Routine (Block 3), mirroring
 * `useStudyData`: local AsyncStorage is authoritative for the UI, every
 * mutation persists immediately, and Supabase sync happens in the
 * background through the outbox (see `src/lib/todoSync.ts`).
 */
export function useTodos(): UseTodos {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [routines, setRoutines] = useState<DailyRoutine[]>([]);
  const [syncPending, setSyncPending] = useState(false);
  const [notificationsBlocked, setNotificationsBlocked] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const userIdRef = useRef(userId);
  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);
  const syncingRef = useRef(false);

  const refreshSyncPending = useCallback(async () => {
    setSyncPending((await getOutbox()).length > 0);
  }, []);

  /** Flush outbox, then pull+merge, then heal local notification schedules. */
  const runSync = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid || syncingRef.current) return;
    syncingRef.current = true;
    try {
      await flushOutbox(uid);
      const merged = await syncFromRemote(uid).catch(() => null);
      if (merged) {
        setTasks(merged.tasks);
        setRoutines(merged.routines);
      }
      await flushOutbox(uid);
      const current = await getRoutines();
      const reconciled = await reconcileRoutineNotifications(current);
      if (JSON.stringify(reconciled) !== JSON.stringify(current)) {
        await saveRoutines(reconciled);
        setRoutines(reconciled);
      }
    } catch {
      // Offline-first: local state/storage stays exactly as it was.
    } finally {
      syncingRef.current = false;
      void refreshSyncPending();
    }
  }, [refreshSyncPending]);

  /* ------------------------------ initial load ----------------------------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [storedTasks, storedRoutines] = await Promise.all([getTasks(), getRoutines()]);
      if (cancelled) return;
      setTasks(storedTasks);
      setRoutines(sortRoutines(storedRoutines));
      setLoading(false);
      await refreshSyncPending();
      setNotificationsBlocked((await getNotificationPermissionState()) === 'denied');
      void initNotifications();
      if (userIdRef.current) {
        // No permission prompt at launch — only register if already granted.
        void registerPushToken(userIdRef.current);
        void runSync();
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once on mount; userId changes are handled by AuthProvider routing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------------------- reconnect / foreground flushing -------------------- */
  useEffect(() => {
    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected) void runSync();
    });
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void runSync();
    });
    return () => {
      unsubscribeNetInfo();
      subscription.remove();
    };
  }, [runSync]);

  /* --------------------------- token rotation ------------------------------ */
  useEffect(() => {
    if (!userId) return;
    const sub = watchPushTokenChanges(userId, () => undefined);
    return () => sub?.remove();
  }, [userId]);

  /* ------------------------- next-routine ticking -------------------------- */
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const nextRoutineId = useMemo(
    () => getNextRoutineId(routines, new Date(nowTick)),
    [routines, nowTick],
  );

  /* --------------------------------- tasks --------------------------------- */

  const addTask = useCallback(
    async (title: string): Promise<Task | null> => {
      const trimmed = title.trim();
      if (!trimmed) return null;
      const now = new Date().toISOString();
      const created: Task = {
        id: makeUuid(),
        title: trimmed,
        isDone: false,
        createdAt: now,
        updatedAt: now,
      };
      const next = [...tasks, created];
      setTasks(next);
      await saveTasks(next);
      await queueOp({ kind: 'task.upsert', id: created.id });
      void refreshSyncPending();
      if (userIdRef.current) void flushOutbox(userIdRef.current).then(refreshSyncPending);
      return created;
    },
    [tasks, refreshSyncPending],
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      const next = tasks.map((t) => (t.id === id ? { ...t, isDone: !t.isDone, updatedAt: now } : t));
      setTasks(next);
      await saveTasks(next);
      await queueOp({ kind: 'task.upsert', id });
      void refreshSyncPending();
      if (userIdRef.current) void flushOutbox(userIdRef.current).then(refreshSyncPending);
    },
    [tasks, refreshSyncPending],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const next = tasks.filter((t) => t.id !== id);
      setTasks(next);
      await saveTasks(next);
      await queueOp({ kind: 'task.delete', id });
      void refreshSyncPending();
      if (userIdRef.current) void flushOutbox(userIdRef.current).then(refreshSyncPending);
    },
    [tasks, refreshSyncPending],
  );

  /* -------------------------------- routines ------------------------------- */

  const addRoutine = useCallback(
    async (input: { title: string; timeOfDay: string; reminder_enabled?: boolean }): Promise<DailyRoutine | null> => {
      const trimmed = input.title.trim();
      if (!trimmed) return null;
      const now = new Date().toISOString();
      const draft: DailyRoutine = {
        id: makeUuid(),
        title: trimmed,
        timeOfDay: input.timeOfDay,
        timezone: getDeviceTimezone(),
        isActive: true,
        notificationId: null,
        reminder_enabled: input.reminder_enabled ?? true,
        createdAt: now,
        updatedAt: now,
      };
      // Contextual permission moment: first routine is when we may prompt.
      // Awaited so token registration owns the (single) permission prompt;
      // the schedule below then sees the already-decided state.
      const uid = userIdRef.current;
      if (uid) await registerPushToken(uid, { requestPermission: true });
      const notificationId = await scheduleRoutineNotification(draft, {
        requestPermission: true,
        reminderEnabled: input.reminder_enabled ?? true,
      });
      setNotificationsBlocked(
        notificationId === null && (await getNotificationPermissionState()) === 'denied',
      );
      const created: DailyRoutine = { ...draft, notificationId };
      const next = sortRoutines([...routines, created]);
      setRoutines(next);
      await saveRoutines(next);
      await queueOp({ kind: 'routine.upsert', id: created.id });
      void refreshSyncPending();
      if (uid) void flushOutbox(uid).then(refreshSyncPending);
      return created;
    },
    [routines, refreshSyncPending],
  );

  const deleteRoutine = useCallback(
    async (id: string) => {
      const target = routines.find((r) => r.id === id);
      const next = routines.filter((r) => r.id !== id);
      setRoutines(next);
      await saveRoutines(next);
      // Cancel the local reminder AND queue the server delete so the
      // Edge Function stops sending for this routine too.
      if (target) await cancelRoutineNotification(target);
      await queueOp({ kind: 'routine.delete', id });
      void refreshSyncPending();
      if (userIdRef.current) void flushOutbox(userIdRef.current).then(refreshSyncPending);
    },
    [routines, refreshSyncPending],
  );

  const editRoutine = useCallback(
    async (id: string, input: { title?: string; timeOfDay?: string; reminder_enabled?: boolean }): Promise<DailyRoutine | null> => {
      const idx = routines.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      const old = routines[idx];
      const now = new Date().toISOString();
      const updated: DailyRoutine = {
        ...old,
        title: input.title?.trim() ?? old.title,
        timeOfDay: input.timeOfDay ?? old.timeOfDay,
        reminder_enabled: input.reminder_enabled ?? old.reminder_enabled,
        updatedAt: now,
      };
      // Cancel old notification
      await cancelRoutineNotification(old);
      // Schedule new if reminder enabled (contextual permission prompt when
      // the edit turns a previously OFF alert back ON).
      const notificationId = await scheduleRoutineNotification(updated, {
        requestPermission: updated.reminder_enabled,
        reminderEnabled: updated.reminder_enabled,
      });
      setNotificationsBlocked(
        notificationId === null && (await getNotificationPermissionState()) === 'denied',
      );
      const finalRoutine = { ...updated, notificationId };
      const next = [...routines];
      next[idx] = finalRoutine;
      const sorted = sortRoutines(next);
      setRoutines(sorted);
      await saveRoutines(sorted);
      await queueOp({ kind: 'routine.upsert', id: finalRoutine.id });
      void refreshSyncPending();
      if (userIdRef.current) void flushOutbox(userIdRef.current).then(refreshSyncPending);
      return finalRoutine;
    },
    [routines, refreshSyncPending],
  );

  return {
    loading,
    tasks,
    routines,
    syncPending,
    notificationsBlocked,
    nextRoutineId,
    remainingCount: tasks.filter((t) => !t.isDone).length,
    addTask,
    toggleTask,
    deleteTask,
    addRoutine,
    editRoutine,
    deleteRoutine,
  };
}
