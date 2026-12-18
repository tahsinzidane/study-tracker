import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getTimerState, saveTimerState, type TimerState } from '@/storage';

type FocusTimer = {
  /** True once the persisted timer record has been read from storage. */
  ready: boolean;
  /** Selected subject chip id. */
  subjectId: string | null;
  running: boolean;
  /** Whole seconds elapsed for the current run (banked + live). */
  elapsedSec: number;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  /** Selects a subject chip — or clears the selection with `null`. */
  selectSubject: (id: string | null) => void;
  /** Zeroes the readout without saving a session. */
  reset: () => void;
  /**
   * Ends the run: returns the final duration + subject (so the caller can
   * persist the session) and resets the timer to 00:00:00.
   * Returns null when nothing has been elapsed yet.
   */
  finish: () => { subjectId: string | null; durationSec: number } | null;
};

/**
 * Single shared focus timer with full background/kill persistence.
 *
 * The source of truth is a TimerState record in AsyncStorage:
 * `{ subjectId, startedAt, accumulatedSec, running }`. Elapsed time is always
 * derived from `startedAt`, so backgrounding the app (or even killing it)
 * never loses progress — on relaunch the clock resumes from the stored stamp.
 *
 * Purity: render never reads the clock. `now` is plain state refreshed only
 * from event handlers and external subscriptions (interval, AppState), and
 * elapsed time is derived from it during render.
 */
export function useFocusTimer(): FocusTimer {
  const [state, setState] = useState<TimerState>({
    subjectId: null,
    startedAt: null,
    accumulatedSec: 0,
    running: false,
  });
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const loadedRef = useRef(false);

  // 1. Hydrate from AsyncStorage once on mount.
  useEffect(() => {
    let cancelled = false;
    getTimerState().then((stored) => {
      if (cancelled) return;
      loadedRef.current = true;
      setNow(Date.now());
      setState(stored);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Persist every mutation (skip the initial default write).
  useEffect(() => {
    if (!loadedRef.current) return;
    void saveTimerState(state);
  }, [state]);

  // 3. Clock ticks while running (external subscription → setState in callback).
  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state.running]);

  // 4. Refresh the clock immediately when the app returns to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') setNow(Date.now());
    });
    return () => subscription.remove();
  }, []);

  // Derived during render — pure: only reads state.
  const elapsedSec =
    state.running && state.startedAt && now > 0
      ? state.accumulatedSec + Math.max(0, Math.floor((now - state.startedAt) / 1000))
      : state.accumulatedSec;

  const start = useCallback(() => {
    setNow(Date.now());
    setState((prev) =>
      prev.running ? prev : { ...prev, running: true, startedAt: Date.now() },
    );
  }, []);

  const pause = useCallback(() => {
    setNow(Date.now());
    setState((prev) => {
      if (!prev.running) return prev;
      const banked =
        prev.accumulatedSec +
        Math.max(0, Math.floor((Date.now() - (prev.startedAt ?? Date.now())) / 1000));
      return { ...prev, running: false, startedAt: null, accumulatedSec: banked };
    });
  }, []);

  const toggle = useCallback(() => {
    if (state.running) pause();
    else start();
  }, [state.running, pause, start]);

  const selectSubject = useCallback((id: string | null) => {
    setState((prev) => (prev.subjectId === id ? prev : { ...prev, subjectId: id }));
  }, []);

  const reset = useCallback(() => {
    setState((prev) => ({ ...prev, running: false, startedAt: null, accumulatedSec: 0 }));
  }, []);

  const finish = useCallback(() => {
    if (elapsedSec <= 0) return null;
    const result = { subjectId: state.subjectId, durationSec: elapsedSec };
    setState((prev) => ({ ...prev, running: false, startedAt: null, accumulatedSec: 0 }));
    return result;
  }, [elapsedSec, state.subjectId]);

  return {
    ready,
    subjectId: state.subjectId,
    running: state.running,
    elapsedSec,
    start,
    pause,
    toggle,
    selectSubject,
    reset,
    finish,
  };
}
