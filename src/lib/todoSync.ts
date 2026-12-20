import { supabase } from '@/lib/supabase';
import { sortRoutines } from '@/lib/routineTime';
import {
  enqueueOp,
  getOutbox,
  getRoutines,
  getTasks,
  saveOutbox,
  saveRoutines,
  saveTasks,
  type DailyRoutine,
  type SyncOp,
  type Task,
} from '@/storage';

/**
 * Supabase sync for Block 3 (todos + daily_routines) — local-first edition.
 *
 * Read path:  pull own rows, merge last-write-wins by `updated_at`, persist.
 * Write path: every local mutation enqueues a SyncOp in the AsyncStorage
 *             outbox; `flushOutbox` pushes ops in order and only removes an
 *             op after the server confirms it. Offline failures simply stay
 *             queued and retry on next launch / reconnect / foreground.
 *
 * Merge rules that keep this safe without a sync protocol:
 * - IDs with a pending upsert op keep the local copy (not yet on server).
 * - IDs with a pending delete op (tombstones) are never resurrected.
 * - A local-only row with NO pending op was deleted on another device
 *   (a successful upsert would have put it on the server), so it is dropped.
 */

type RemoteTask = {
  id: string;
  title: string;
  is_done: boolean;
  created_at: string;
  updated_at: string;
};

type RemoteRoutine = {
  id: string;
  title: string;
  time_of_day: string;
  timezone: string;
  is_active: boolean;
  reminder_enabled?: boolean;
  created_at: string;
  updated_at: string;
};

export function queueOp(op: SyncOp): Promise<void> {
  return enqueueOp(op).then(() => undefined);
}

async function pushTask(task: Task, userId: string): Promise<void> {
  const { error } = await supabase.from('todos').upsert({
    id: task.id,
    user_id: userId,
    title: task.title,
    is_done: task.isDone,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
  });
  if (error) throw error;
}

async function pushRoutine(routine: DailyRoutine, userId: string): Promise<void> {
  const { error } = await supabase.from('daily_routines').upsert({
    id: routine.id,
    user_id: userId,
    title: routine.title,
    // Postgres `time` accepts HH:mm; keep seconds explicit.
    time_of_day: routine.timeOfDay.length === 5 ? `${routine.timeOfDay}:00` : routine.timeOfDay,
    timezone: routine.timezone,
    is_active: routine.isActive,
    reminder_enabled: routine.reminder_enabled ?? true,
    created_at: routine.createdAt,
    updated_at: routine.updatedAt,
  });
  if (error) throw error;
}

/**
 * Push queued ops in order. Returns true when the outbox is fully drained.
 * Re-reads the outbox + payloads per op so ops enqueued *during* a flush
 * (rapid toggles) are preserved instead of being overwritten.
 */
export async function flushOutbox(userId: string | null): Promise<boolean> {
  if (!userId) return false;

  for (;;) {
    const ops = await getOutbox();
    const op = ops[0];
    if (!op) return true;

    try {
      switch (op.kind) {
        case 'task.upsert': {
          const task = (await getTasks()).find((t) => t.id === op.id);
          // Row vanished locally (deleted after queueing) — the delete op,
          // queued after this one, is the one that matters.
          if (task) await pushTask(task, userId);
          break;
        }
        case 'task.delete': {
          const { error } = await supabase
            .from('todos')
            .delete()
            .eq('id', op.id)
            .eq('user_id', userId);
          if (error) throw error;
          break;
        }
        case 'routine.upsert': {
          const routine = (await getRoutines()).find((r) => r.id === op.id);
          if (routine) await pushRoutine(routine, userId);
          break;
        }
        case 'routine.delete': {
          const { error } = await supabase
            .from('daily_routines')
            .delete()
            .eq('id', op.id)
            .eq('user_id', userId);
          if (error) throw error;
          break;
        }
      }
    } catch {
      // Offline / table missing / RLS — keep this and all later ops queued.
      return false;
    }

    const latest = await getOutbox();
    await saveOutbox(latest.filter((o) => !(o.kind === op.kind && o.id === op.id)));
  }
}

/**
 * Pull own rows from Supabase, merge into local storage, and return the
 * merged local state. Throws are swallowed by callers — on any failure the
 * stored local data is left untouched.
 */
export async function syncFromRemote(
  userId: string,
): Promise<{ tasks: Task[]; routines: DailyRoutine[] }> {
  const [localTasks, localRoutines, outbox] = await Promise.all([
    getTasks(),
    getRoutines(),
    getOutbox(),
  ]);

  const [tasksRes, routinesRes] = await Promise.all([
    supabase
      .from('todos')
      .select('id,title,is_done,created_at,updated_at')
      .eq('user_id', userId),
    supabase
      .from('daily_routines')
      .select('id,title,time_of_day,timezone,reminder_enabled,is_active,created_at,updated_at')
      .eq('user_id', userId),
  ]);
  if (tasksRes.error) throw tasksRes.error;
  if (routinesRes.error) throw routinesRes.error;

  const pendingUpserts = new Set(
    outbox.filter((o) => o.kind.endsWith('.upsert')).map((o) => o.id),
  );
  const pendingDeletes = new Set(
    outbox.filter((o) => o.kind.endsWith('.delete')).map((o) => o.id),
  );

  const mergedTasks = mergeTasks(
    localTasks,
    (tasksRes.data ?? []) as RemoteTask[],
    pendingUpserts,
    pendingDeletes,
  );
  const mergedRoutines = mergeRoutines(
    localRoutines,
    (routinesRes.data ?? []) as RemoteRoutine[],
    pendingUpserts,
    pendingDeletes,
  );

  await saveTasks(mergedTasks);
  await saveRoutines(mergedRoutines);
  return { tasks: mergedTasks, routines: mergedRoutines };
}

function mergeTasks(
  local: Task[],
  remote: RemoteTask[],
  pendingUpserts: Set<string>,
  pendingDeletes: Set<string>,
): Task[] {
  const byId = new Map<string, Task>();
  for (const row of remote) {
    if (pendingDeletes.has(row.id)) continue;
    byId.set(row.id, {
      id: row.id,
      title: row.title,
      isDone: row.is_done,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  for (const task of local) {
    if (pendingDeletes.has(task.id)) continue;
    const remoteRow = byId.get(task.id);
    if (!remoteRow) {
      // Local-only: keep only while its creation is still queued to push.
      if (pendingUpserts.has(task.id)) byId.set(task.id, task);
      continue;
    }
    if (pendingUpserts.has(task.id) || task.updatedAt > remoteRow.updatedAt) {
      byId.set(task.id, task);
    }
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function mergeRoutines(
  local: DailyRoutine[],
  remote: RemoteRoutine[],
  pendingUpserts: Set<string>,
  pendingDeletes: Set<string>,
): DailyRoutine[] {
  const localById = new Map(local.map((r) => [r.id, r]));
  const byId = new Map<string, DailyRoutine>();
  for (const row of remote) {
    if (pendingDeletes.has(row.id)) continue;
    const localRow = localById.get(row.id);
    byId.set(row.id, {
      id: row.id,
      title: row.title,
      // Postgres returns `HH:mm:ss` for time columns — normalize to HH:mm.
      timeOfDay: row.time_of_day.slice(0, 5),
      timezone: row.timezone,
      reminder_enabled: row.reminder_enabled ?? true,
      isActive: row.is_active,
      notificationId: localRow?.notificationId ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  for (const routine of local) {
    if (pendingDeletes.has(routine.id)) continue;
    const remoteRow = byId.get(routine.id);
    if (!remoteRow) {
      if (pendingUpserts.has(routine.id)) byId.set(routine.id, routine);
      continue;
    }
    if (pendingUpserts.has(routine.id) || routine.updatedAt > remoteRow.updatedAt) {
      byId.set(routine.id, routine);
    }
  }
  return sortRoutines([...byId.values()]);
}
