/**
 * AsyncStorage key names for all locally persisted app data.
 * Offline-first: study data never talks to a server; Block 3 todo/routine
 * data is local-first with an outbox for later Supabase sync.
 */
export const storageKeys = {
  subjects: '@study/subjects',
  goalMinutes: '@study/goal_minutes',
  sessions: '@study/sessions',
  timer: '@study/timer',
  // Block 3 — Todos / Routine
  tasks: '@study/tasks',
  routines: '@study/daily_routines',
  syncOutbox: '@study/sync_outbox',
  pushToken: '@study/push_token',
} as const;

export type StorageKey = (typeof storageKeys)[keyof typeof storageKeys];
