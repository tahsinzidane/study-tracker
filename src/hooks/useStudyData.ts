import { useCallback, useEffect, useMemo, useState } from 'react';

import { toDateKey } from '@/lib/format';
import {
  DEFAULT_GOAL_MINUTES,
  getGoalMinutes,
  getSessions,
  getSubjects,
  makeId,
  saveGoalMinutes,
  saveSessions,
  saveSubjects,
  type StudySession,
  type Subject,
} from '@/storage';

/** Hard cap on subject names (keeps pills short and avoids paragraph-sized input). */
export const MAX_SUBJECT_NAME_LENGTH = 20;

export type UseStudyData = {
  loading: boolean;
  subjects: Subject[];
  goalMinutes: number;
  /** All sessions, newest first. */
  sessions: StudySession[];
  /** Sessions logged on the current local day, newest first. */
  todaySessions: StudySession[];
  /** Total focused seconds today. */
  todaySeconds: number;
  /** Consecutive days (ending today or yesterday) with ≥1 session. */
  streak: number;
  addSubject: (name: string) => Promise<Subject | null>;
  removeSubject: (id: string) => Promise<void>;
  addSession: (input: {
    subjectId: string;
    subject: string;
    startedAt: number;
    durationSec: number;
  }) => void;
  removeSession: (id: string) => void;
  updateGoal: (minutes: number) => Promise<void>;
};

/**
 * Single source of truth for locally stored study data.
 * Loads from AsyncStorage once on mount, keeps React state in sync and
 * persists every mutation immediately (offline-first).
 */
export function useStudyData(): UseStudyData {
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [goalMinutes, setGoalMinutes] = useState(DEFAULT_GOAL_MINUTES);
  const [sessions, setSessions] = useState<StudySession[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [nextSubjects, nextGoal, nextSessions] = await Promise.all([
        getSubjects(),
        getGoalMinutes(),
        getSessions(),
      ]);
      if (cancelled) return;
      setSubjects(nextSubjects);
      setGoalMinutes(nextGoal);
      // Newest first for the log list.
      setSessions(nextSessions.sort((a, b) => b.endedAt - a.endedAt));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addSubject = useCallback(
    async (name: string): Promise<Subject | null> => {
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > MAX_SUBJECT_NAME_LENGTH) return null;
      if (subjects.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) return null;
      const created: Subject = { id: makeId('subject'), name: trimmed };
      const next = [...subjects, created];
      setSubjects(next);
      await saveSubjects(next);
      return created;
    },
    [subjects],
  );

  /**
   * Deletes a subject immediately (state + AsyncStorage).
   * Logged sessions are intentionally left intact — history keeps the name
   * each session was recorded under.
   */
  const removeSubject = useCallback(
    async (id: string) => {
      const next = subjects.filter((s) => s.id !== id);
      setSubjects(next);
      await saveSubjects(next);
    },
    [subjects],
  );

  const addSession = useCallback<UseStudyData['addSession']>(
    ({ subjectId, subject, startedAt, durationSec }) => {
      const endedAt = Date.now();
      const session: StudySession = {
        id: makeId('session'),
        subjectId,
        subject,
        startedAt,
        endedAt,
        durationSec,
        dateKey: toDateKey(new Date(endedAt)),
      };
      setSessions((prev) => [session, ...prev]);
    },
    [],
  );

  const removeSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // Persist the session list on every change (after hydration — never
  // before, or the initial empty state would clobber stored data).
  useEffect(() => {
    if (loading) return;
    void saveSessions(sessions);
  }, [sessions, loading]);

  const updateGoal = useCallback(async (minutes: number) => {
    const clamped = Math.min(24 * 60, Math.max(5, Math.floor(minutes)));
    setGoalMinutes(clamped);
    await saveGoalMinutes(clamped);
  }, []);

  const todayKey = toDateKey();

  const todaySessions = useMemo(
    () => sessions.filter((s) => s.dateKey === todayKey),
    [sessions, todayKey],
  );

  const todaySeconds = useMemo(
    () => todaySessions.reduce((sum, s) => sum + s.durationSec, 0),
    [todaySessions],
  );

  const streak = useMemo(() => computeStreak(sessions, todayKey), [sessions, todayKey]);

  return {
    loading,
    subjects,
    goalMinutes,
    sessions,
    todaySessions,
    todaySeconds,
    streak,
    addSubject,
    removeSubject,
    addSession,
    removeSession,
    updateGoal,
  };
}

/**
 * Consecutive days with ≥1 session, counted back from today.
 * If today has no session yet but yesterday does, yesterday's streak is kept.
 */
function computeStreak(sessions: StudySession[], todayKey: string): number {
  if (sessions.length === 0) return 0;
  const activeDays = new Set(sessions.map((s) => s.dateKey));

  const cursor = new Date();
  const today = toDateKey(cursor);
  if (!activeDays.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(toDateKey(cursor))) return 0;
  }

  let count = 0;
  while (activeDays.has(toDateKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
