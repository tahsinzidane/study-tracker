import AsyncStorage from '@react-native-async-storage/async-storage';

import { storageKeys } from './keys';

/**
 * Offline-first study data layer.
 *
 * Everything the Home screen needs (subjects, daily goal, active timer,
 * completed sessions) lives in AsyncStorage — zero network / Supabase calls.
 * All helpers are plain async functions so the UI hooks own React state.
 */

export type Subject = {
  id: string;
  name: string;
};

export type StudySession = {
  id: string;
  subjectId: string;
  subject: string;
  /** Epoch ms when the run started. */
  startedAt: number;
  /** Epoch ms when "Finish & Save" was tapped. */
  endedAt: number;
  durationSec: number;
  /** Local day key (`YYYY-MM-DD`) — used for "today" filtering + streaks. */
  dateKey: string;
};

export type TimerState = {
  /** Currently selected subject chip (null = none chosen yet). */
  subjectId: string | null;
  /** Epoch ms of the last start, or null while paused. */
  startedAt: number | null;
  /** Seconds banked across previous start/pause cycles. */
  accumulatedSec: number;
  running: boolean;
};

export const DEFAULT_GOAL_MINUTES = 3 * 60; // 3h 00m

export const INITIAL_TIMER_STATE: TimerState = {
  subjectId: null,
  startedAt: null,
  accumulatedSec: 0,
  running: false,
};

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    // Corrupt or unavailable storage — treat as empty rather than crash.
    return null;
  }
}

async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Best-effort persistence; the in-memory state still works this session.
  }
}

/* ------------------------------ Subjects ------------------------------ */

/** The four subjects older builds auto-seeded — used only for migration. */
const LEGACY_SEEDED_SUBJECTS = ['Study', 'Math', 'History', 'Coding'];

/**
 * Zero pre-seeded subjects: first launch starts with `[]` and the user
 * creates their own. One-time migration also clears the old auto-seeded
 * defaults (only when nothing has been logged yet, so real data is safe).
 */
export async function getSubjects(): Promise<Subject[]> {
  const stored = await readJSON<Subject[]>(storageKeys.subjects);
  if (!stored) return [];

  if (isLegacySeededDefaults(stored)) {
    const sessions = await getSessions();
    if (sessions.length === 0) {
      await writeJSON(storageKeys.subjects, []);
      return [];
    }
  }

  return stored;
}

/** True when the list is exactly the old auto-seeded default set, in order. */
function isLegacySeededDefaults(subjects: Subject[]): boolean {
  return (
    subjects.length === LEGACY_SEEDED_SUBJECTS.length &&
    subjects.every((s, i) => s.id === `subject_${i + 1}` && s.name === LEGACY_SEEDED_SUBJECTS[i])
  );
}

export function saveSubjects(subjects: Subject[]): Promise<void> {
  return writeJSON(storageKeys.subjects, subjects);
}

/* ---------------------------- Daily goal ----------------------------- */

export async function getGoalMinutes(): Promise<number> {
  const stored = await readJSON<number>(storageKeys.goalMinutes);
  if (typeof stored === 'number' && Number.isFinite(stored) && stored > 0) {
    return stored;
  }
  await writeJSON(storageKeys.goalMinutes, DEFAULT_GOAL_MINUTES);
  return DEFAULT_GOAL_MINUTES;
}

export function saveGoalMinutes(minutes: number): Promise<void> {
  return writeJSON(storageKeys.goalMinutes, minutes);
}

/* ----------------------------- Sessions ------------------------------ */

export async function getSessions(): Promise<StudySession[]> {
  const stored = await readJSON<StudySession[]>(storageKeys.sessions);
  return stored ?? [];
}

export function saveSessions(sessions: StudySession[]): Promise<void> {
  return writeJSON(storageKeys.sessions, sessions);
}

/* --------------------------- Active timer ---------------------------- */

export async function getTimerState(): Promise<TimerState> {
  const stored = await readJSON<TimerState>(storageKeys.timer);
  if (!stored) return INITIAL_TIMER_STATE;
  // Heal partial/corrupt records so the timer can always render.
  return {
    subjectId: typeof stored.subjectId === 'string' ? stored.subjectId : null,
    startedAt: typeof stored.startedAt === 'number' ? stored.startedAt : null,
    accumulatedSec: typeof stored.accumulatedSec === 'number' ? stored.accumulatedSec : 0,
    running: Boolean(stored.running) && typeof stored.startedAt === 'number',
  };
}

export function saveTimerState(state: TimerState): Promise<void> {
  return writeJSON(storageKeys.timer, state);
}
