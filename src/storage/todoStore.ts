import AsyncStorage from '@react-native-async-storage/async-storage';

import { storageKeys } from './keys';

/**
 * Offline-first storage for Block 3 data: today's tasks + daily routines.
 *
 * Everything is readable/writable offline. Supabase sync (see
 * `src/lib/todoSync.ts`) only ever reads/writes through these helpers plus
 * the outbox below, so the UI never blocks on the network.
 */

export type Task = {
  /** UUID v4 — used as the Supabase `todos.id` primary key too. */
  id: string;
  title: string;
  isDone: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

export type DailyRoutine = {
  /** UUID v4 — used as the Supabase `daily_routines.id` primary key too. */
  id: string;
  title: string;
  /** Canonical 24h wall-clock time, `HH:mm` (e.g. `09:00`, `15:00`). */
  timeOfDay: string;
  /** IANA timezone captured when the routine was created (e.g. `Asia/Dhaka`). */
  timezone: string;
  /** Whether a daily reminder should fire for this routine. */
  reminder_enabled: boolean;
  isActive: boolean;
  /** Local scheduled-notification identifier (device-local, never synced). */
  notificationId: string | null;
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

/** A queued server mutation, flushed by `todoSync.flushOutbox`. */
export type SyncOp =
  | { kind: 'task.upsert'; id: string }
  | { kind: 'task.delete'; id: string }
  | { kind: 'routine.upsert'; id: string }
  | { kind: 'routine.delete'; id: string };

/** UUID v4 from Math.random — avoids a crypto dependency. */
export function makeUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Best-effort persistence; in-memory state still works this session.
  }
}

/* -------------------------------- Tasks -------------------------------- */

export async function getTasks(): Promise<Task[]> {
  const stored = await readJSON<Task[]>(storageKeys.tasks);
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string')
    .map((t) => ({
      id: t.id,
      title: t.title,
      isDone: Boolean(t.isDone),
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date(0).toISOString(),
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : new Date(0).toISOString(),
    }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function saveTasks(tasks: Task[]): Promise<void> {
  return writeJSON(storageKeys.tasks, tasks);
}

/* ----------------------------- Daily routines --------------------------- */

export async function getRoutines(): Promise<DailyRoutine[]> {
  const stored = await readJSON<DailyRoutine[]>(storageKeys.routines);
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string')
    .map((r) => ({
      id: r.id,
      title: r.title,
      timeOfDay: typeof r.timeOfDay === 'string' ? r.timeOfDay : '09:00',
      timezone: typeof r.timezone === 'string' ? r.timezone : 'UTC',
      reminder_enabled: typeof r.reminder_enabled === 'boolean' ? r.reminder_enabled : true,
      isActive: r.isActive !== false,
      notificationId: typeof r.notificationId === 'string' ? r.notificationId : null,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date(0).toISOString(),
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date(0).toISOString(),
    }));
}

export function saveRoutines(routines: DailyRoutine[]): Promise<void> {
  return writeJSON(storageKeys.routines, routines);
}

/* ------------------------------ Sync outbox ----------------------------- */

export async function getOutbox(): Promise<SyncOp[]> {
  const stored = await readJSON<SyncOp[]>(storageKeys.syncOutbox);
  return Array.isArray(stored) ? stored : [];
}

export function saveOutbox(ops: SyncOp[]): Promise<void> {
  return writeJSON(storageKeys.syncOutbox, ops);
}

/** Queue an op, replacing any queued op of the same kind for the same id. */
export async function enqueueOp(op: SyncOp): Promise<SyncOp[]> {
  const current = await getOutbox();
  const next = [...current.filter((o) => !(o.kind === op.kind && o.id === op.id)), op];
  await saveOutbox(next);
  return next;
}

export async function getPushToken(): Promise<string | null> {
  return readJSON<string>(storageKeys.pushToken);
}

export function savePushToken(token: string | null): Promise<void> {
  return writeJSON(storageKeys.pushToken, token);
}
