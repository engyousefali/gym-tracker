import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * UI state of the workout in progress. The workout data itself (session, exercises, sets) lives in
 * SQLite; this only remembers where the user is and the rest timer, so a killed app reopens on the
 * same exercise with the timer still counting.
 *
 * Rest timer (counts up): never a running counter, only timestamps.
 *   elapsed = pausedElapsedMs + (restStartedAt ? now - restStartedAt : 0)
 * running: restStartedAt != null · paused: restStartedAt == null && pausedElapsedMs > 0 · idle: neither.
 * On Android the same state is mirrored in the rest-timer notification (src/features/timer).
 *
 * Set stopwatch (timed exercises: cardio, plank): one at a time, also a start timestamp only.
 */
type WorkoutState = {
  sessionId: number | null;
  exerciseIndex: number;
  restStartedAt: number | null; // epoch ms of the current running stretch
  pausedElapsedMs: number; // time counted before the current stretch (pauses)
  timerUpdatedAt: number; // last timer change, to reconcile with the notification's buttons
  setTimer: { setId: number; startedAt: number } | null; // running stopwatch of a timed set
  setPosition: (sessionId: number, exerciseIndex: number) => void;
  /** "+ مجموعة": returns the rest just finished (whole seconds, null if the timer was idle) and restarts from 0. */
  lapRest: (now?: number) => number | null;
  pauseRest: (now?: number) => void;
  resumeRest: (now?: number) => void;
  resetRest: (now?: number) => void;
  /** Takes a timer state changed elsewhere (notification button) if it is newer than ours. */
  adoptTimer: (t: { restStartedAt: number | null; pausedElapsedMs: number; updatedAt: number }) => void;
  startSetTimer: (setId: number, now?: number) => void;
  /** Stops the stopwatch and returns the timed set and its whole seconds (null if none was running). */
  stopSetTimer: (now?: number) => { setId: number; seconds: number } | null;
  clear: () => void;
};

export function restElapsedMs(
  { restStartedAt, pausedElapsedMs }: Pick<WorkoutState, 'restStartedAt' | 'pausedElapsedMs'>,
  now = Date.now(),
): number {
  return pausedElapsedMs + (restStartedAt != null ? Math.max(0, now - restStartedAt) : 0);
}

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set, get) => ({
      sessionId: null,
      exerciseIndex: 0,
      restStartedAt: null,
      pausedElapsedMs: 0,
      timerUpdatedAt: 0,
      setTimer: null,

      setPosition: (sessionId, exerciseIndex) =>
        set((s) =>
          s.sessionId === sessionId
            ? { exerciseIndex }
            : // A different workout: start clean, timer included.
              { sessionId, exerciseIndex, restStartedAt: null, pausedElapsedMs: 0, timerUpdatedAt: Date.now(), setTimer: null },
        ),

      lapRest: (now = Date.now()) => {
        const s = get();
        const idle = s.restStartedAt == null && s.pausedElapsedMs === 0;
        const rest = idle ? null : Math.round(restElapsedMs(s, now) / 1000);
        set({ restStartedAt: now, pausedElapsedMs: 0, timerUpdatedAt: now });
        return rest;
      },

      pauseRest: (now = Date.now()) => {
        const s = get();
        if (s.restStartedAt == null) return;
        set({ restStartedAt: null, pausedElapsedMs: restElapsedMs(s, now), timerUpdatedAt: now });
      },

      resumeRest: (now = Date.now()) => {
        if (get().restStartedAt != null) return;
        set({ restStartedAt: now, timerUpdatedAt: now });
      },

      resetRest: (now = Date.now()) =>
        set((s) => ({ pausedElapsedMs: 0, restStartedAt: s.restStartedAt != null ? now : null, timerUpdatedAt: now })),

      adoptTimer: ({ restStartedAt, pausedElapsedMs, updatedAt }) => {
        if (updatedAt > get().timerUpdatedAt) set({ restStartedAt, pausedElapsedMs, timerUpdatedAt: updatedAt });
      },

      startSetTimer: (setId, now = Date.now()) => set({ setTimer: { setId, startedAt: now } }),

      stopSetTimer: (now = Date.now()) => {
        const t = get().setTimer;
        if (!t) return null;
        set({ setTimer: null });
        return { setId: t.setId, seconds: Math.max(0, Math.round((now - t.startedAt) / 1000)) };
      },

      clear: () =>
        set({
          sessionId: null,
          exerciseIndex: 0,
          restStartedAt: null,
          pausedElapsedMs: 0,
          timerUpdatedAt: Date.now(),
          setTimer: null,
        }),
    }),
    {
      name: 'active-workout',
      // Synchronous kv-store (SQLite-backed) so state is hydrated before the first render.
      storage: createJSONStorage(() => ({
        getItem: (key) => Storage.getItemSync(key),
        setItem: (key, value) => Storage.setItemSync(key, value),
        removeItem: (key) => {
          Storage.removeItemSync(key);
        },
      })),
      partialize: ({ sessionId, exerciseIndex, restStartedAt, pausedElapsedMs, timerUpdatedAt, setTimer }) => ({
        sessionId,
        exerciseIndex,
        restStartedAt,
        pausedElapsedMs,
        timerUpdatedAt,
        setTimer,
      }),
    },
  ),
);
