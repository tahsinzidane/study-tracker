import type { DailyRoutine } from '@/storage';

/**
 * Pure time helpers for daily routines. `timeOfDay` is canonical `HH:mm`
 * (24h); display formatting goes through 12h AM/PM like the rest of the app.
 * Highlighting is computed against the device's local clock (v1) — the
 * stored IANA `timezone` is what the server-side sender uses.
 */

export type ParsedTimeOfDay = { hour: number; minute: number; totalMinutes: number };

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeOfDay(timeOfDay: string): ParsedTimeOfDay | null {
  const match = TIME_RE.exec(timeOfDay);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return { hour, minute, totalMinutes: hour * 60 + minute };
}

export function isValidTimeOfDay(timeOfDay: string): boolean {
  return parseTimeOfDay(timeOfDay) !== null;
}

/** `09:00` → `09:00 AM`, `15:30` → `03:30 PM`. Invalid input passes through. */
export function formatTimeOfDay(timeOfDay: string): string {
  const parsed = parseTimeOfDay(timeOfDay);
  if (!parsed) return timeOfDay;
  const hours12 = parsed.hour % 12 === 0 ? 12 : parsed.hour % 12;
  const suffix = parsed.hour < 12 ? 'AM' : 'PM';
  return `${String(hours12).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')} ${suffix}`;
}

/** Local `Date` → canonical `HH:mm`. */
export function timeOfDayFromDate(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function compareRoutines(a: DailyRoutine, b: DailyRoutine): number {
  const pa = parseTimeOfDay(a.timeOfDay)?.totalMinutes ?? 0;
  const pb = parseTimeOfDay(b.timeOfDay)?.totalMinutes ?? 0;
  if (pa !== pb) return pa - pb;
  return a.title.localeCompare(b.title);
}

export function sortRoutines(routines: DailyRoutine[]): DailyRoutine[] {
  return [...routines].sort(compareRoutines);
}

/**
 * The "next up" routine: first active item at or after `now` today,
 * wrapping to tomorrow's first item once today's are all past.
 * Returns null when there are no active routines.
 */
export function getNextRoutineId(routines: DailyRoutine[], now: Date = new Date()): string | null {
  const active = sortRoutines(routines.filter((r) => r.isActive));
  if (active.length === 0) return null;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const upcoming = active.find((r) => {
    const parsed = parseTimeOfDay(r.timeOfDay);
    return parsed !== null && parsed.totalMinutes >= nowMinutes;
  });
  return (upcoming ?? active[0]).id;
}

/** Device IANA timezone, falling back to UTC where Intl is unavailable. */
export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
