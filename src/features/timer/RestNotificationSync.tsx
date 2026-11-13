import { useEffect, useRef } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';

import { useDbQuery } from '@/db/useDbQuery';
import { getRestNotificationInfo } from '@/db/workout';
import { useWorkoutStore } from '@/store/workout';

import { RestTimer } from '../../../modules/rest-timer';

/** Android 13+ needs a runtime permission before any notification is shown. Asked once per app run. */
let permissionAsked = false;
async function ensurePermission() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33 || permissionAsked) return;
  permissionAsked = true;
  const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (!(await PermissionsAndroid.check(perm))) await PermissionsAndroid.request(perm);
}

/**
 * Mirrors the rest timer into the Android ongoing notification (renders nothing).
 * App → notification: on every timer/exercise change. Notification → app: its buttons send an
 * event while the app is alive, and on resume we read its state in case it changed while we were away.
 * No-op where the native module is missing (Expo Go, iOS).
 */
export function RestNotificationSync() {
  if (!RestTimer) return null;
  return <Sync />;
}

function Sync() {
  const native = RestTimer!;
  const sessionId = useWorkoutStore((s) => s.sessionId);
  const index = useWorkoutStore((s) => s.exerciseIndex);
  const restStartedAt = useWorkoutStore((s) => s.restStartedAt);
  const pausedElapsedMs = useWorkoutStore((s) => s.pausedElapsedMs);
  const timerUpdatedAt = useWorkoutStore((s) => s.timerUpdatedAt);
  const adoptTimer = useWorkoutStore((s) => s.adoptTimer);

  const info = useDbQuery(
    () => (sessionId != null ? getRestNotificationInfo(sessionId, index) : null),
    [sessionId, index],
  );
  // Starts true so the first idle render also clears a notification left over from an earlier run.
  const shownRef = useRef(true);

  const active = restStartedAt != null || pausedElapsedMs > 0;
  const name = info?.name;
  const equipment = info?.equipment;
  const setCount = info?.setCount ?? 0;

  useEffect(() => {
    if (!name || !active) {
      if (shownRef.current) native.hide();
      shownRef.current = false;
      return;
    }
    ensurePermission().finally(() => {
      native.show({
        restStartedAt,
        pausedElapsedMs,
        updatedAt: timerUpdatedAt,
        runningTitle: `راحة · ${name}`,
        pausedTitle: `الراحة واقفة · ${name}`,
        body: [`المجموعة الجاية: ${setCount + 1}`, equipment].filter(Boolean).join(' · '),
      });
    });
    shownRef.current = true;
  }, [native, name, equipment, setCount, active, restStartedAt, pausedElapsedMs, timerUpdatedAt]);

  useEffect(() => {
    const adoptNative = () => {
      const state = native.getState();
      if (state) adoptTimer(state);
    };
    adoptNative();
    const action = native.addListener('onAction', adoptTimer);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && adoptNative());
    return () => {
      action.remove();
      appState.remove();
    };
  }, [native, adoptTimer]);

  return null;
}
