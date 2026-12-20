import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { colors } from '@/theme';

/**
 * Over-the-air (OTA) update helpers — manual-check strategy.
 *
 * `app.json` sets `updates.checkAutomatically: "NEVER"`, so nothing happens
 * at native launch (`fallbackToCacheTimeout: 0` also means the splash never
 * waits on the network). Instead, `checkForUpdateInBackground()` is called
 * after startup and on every foreground return: it checks, downloads in the
 * background, and the UI (via `Updates.useUpdates()` in the root layout)
 * offers a manga-styled restart prompt once the update is pending.
 *
 * Offline-first safe by construction:
 * - Never throws and never blocks startup — every failure path resolves to
 *   a quiet outcome and the embedded bundle keeps running.
 * - Skipped entirely in dev (`__DEV__`), on web, and whenever
 *   `Updates.isEnabled` is false (Expo Go, missing/invalid config).
 * - A timeout only abandons *awaiting*: a download abandoned mid-flight
 *   still lands in the native cache and surfaces via `useUpdates()` on the
 *   next foreground check.
 */

const CHECK_TIMEOUT_MS = 15_000;
const FETCH_TIMEOUT_MS = 45_000;
/** Minimum gap between manual checks — foreground spam must not hammer EAS. */
const MIN_CHECK_INTERVAL_MS = 60_000;

export type UpdateCheckOutcome =
  | 'skipped' // dev / web / updates disabled
  | 'cooldown' // a check ran too recently, or one is already in flight
  | 'no-update' // server says the running bundle is current
  | 'downloaded' // new update fetched; pending restart (or prompt)
  | 'rollback' // server sent a rollback-to-embedded directive — applied natively
  | 'error'; // offline / timeout / unexpected — swallowed on purpose

let inFlight: Promise<UpdateCheckOutcome> | null = null;
let lastCheckAt = 0;
let launchChecked = false;

function isUpdatesUsable(): boolean {
  return !__DEV__ && Platform.OS !== 'web' && Updates.isEnabled;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('expo-updates timeout')), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Check for a new update and download it in the background. Safe to call
 * fire-and-forget (`void checkForUpdateInBackground()`) from mount and
 * AppState effects; concurrent/repeat calls are de-duped.
 */
export function checkForUpdateInBackground(): Promise<UpdateCheckOutcome> {
  if (!isUpdatesUsable()) return Promise.resolve('skipped');
  if (inFlight) return inFlight;

  const now = Date.now();
  if (now - lastCheckAt < MIN_CHECK_INTERVAL_MS && lastCheckAt !== 0) {
    return Promise.resolve('cooldown');
  }
  lastCheckAt = now;

  inFlight = (async (): Promise<UpdateCheckOutcome> => {
    try {
      const check = await withTimeout(Updates.checkForUpdateAsync(), CHECK_TIMEOUT_MS);
      if (check.isRollBackToEmbedded) return 'rollback';
      if (!check.isAvailable) return 'no-update';

      const fetched = await withTimeout(Updates.fetchUpdateAsync(), FETCH_TIMEOUT_MS);
      if (fetched.isRollBackToEmbedded) return 'rollback';
      return fetched.isNew ? 'downloaded' : 'no-update';
    } catch (error) {
      if (__DEV__) console.warn('[updates] background check failed', error);
      return 'error';
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

/**
 * Once-per-launch OTA check — the root layout calls this ~1500ms after the
 * app is ready. Repeat calls in the same JS launch are ignored; foreground
 * re-checks use `checkForUpdateInBackground` instead.
 *
 * Never forces a reload: a downloaded update is offered via the prompt (or
 * applies on the next cold start), so an in-progress focus session is safe.
 */
export function checkForOtaUpdate(): Promise<UpdateCheckOutcome> {
  if (!isUpdatesUsable()) return Promise.resolve('skipped');
  if (launchChecked) return Promise.resolve('cooldown');
  launchChecked = true;
  return checkForUpdateInBackground();
}

/**
 * Restart into the downloaded update. The reload screen uses the paper
 * background so the brief restart flash matches the manga UI.
 * Returns false (instead of throwing) when reload isn't possible.
 */
export async function reloadApp(): Promise<boolean> {
  if (!isUpdatesUsable()) return false;
  try {
    await Updates.reloadAsync({
      reloadScreenOptions: { backgroundColor: colors.paper },
    });
    return true;
  } catch {
    return false;
  }
}

/** Diagnostics for the currently running bundle (e.g. a future Settings row). */
export function getRunningUpdateInfo() {
  return {
    channel: Updates.channel,
    runtimeVersion: Updates.runtimeVersion,
    updateId: Updates.updateId,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    isEmergencyLaunch: Updates.isEmergencyLaunch,
  };
}
