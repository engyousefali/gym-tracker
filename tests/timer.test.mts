// Workout store: rest timer math (timestamps only), persistence, notification reconcile, set stopwatch.
import assert from 'node:assert/strict';

import { load } from './harness.mts';

const { useWorkoutStore: store, restElapsedMs } = await load('store/workout');
const s = () => store.getState();
const el = (now: number) => restElapsedMs(s(), now) / 1000;

s().setPosition(7, 0);
assert.equal(s().lapRest(1_000), null, 'first "+": idle timer → no rest saved');
assert.equal(el(61_000), 60, 'running 60s');
s().pauseRest(31_000);
assert.equal(el(500_000), 30, 'paused at 30s stays 30s');
s().resumeRest(600_000);
assert.equal(el(610_000), 40, 'resume continues from 30');
assert.equal(s().lapRest(610_400), 40, 'second "+" saves 40s (rounded) and restarts');
assert.equal(el(615_400), 5, 'restarted from 0');
s().resetRest(620_000);
assert.equal(el(620_000), 0, 'reset while running → 0, still running');
assert.equal(el(625_000), 5);
s().pauseRest(626_000);
s().resetRest(700_000);
assert.deepEqual([s().restStartedAt, s().pausedElapsedMs], [null, 0], 'reset while paused → idle');

// Persisted as timestamps: after the app is killed, 90s later reads 01:30.
s().lapRest(1_000_000);
const saved = JSON.parse((globalThis as any).__kv.get('active-workout')).state;
assert.equal(saved.restStartedAt, 1_000_000);
assert.equal(restElapsedMs(saved, 1_090_000) / 1000, 90);

// Notification buttons: newer native state wins, older is ignored.
s().adoptTimer({ restStartedAt: null, pausedElapsedMs: 45_000, updatedAt: 1_045_000 });
assert.equal(el(2_000_000), 45, 'adopted pause from notification');
s().adoptTimer({ restStartedAt: 900_000, pausedElapsedMs: 0, updatedAt: 1_000_000 });
assert.equal(s().pausedElapsedMs, 45_000, 'stale native state ignored');
s().resumeRest(1_100_000);
assert.equal(s().timerUpdatedAt, 1_100_000, 'local change stamps updatedAt');

// Set stopwatch (timed exercises): one at a time, persisted, returns whole seconds.
assert.equal(s().stopSetTimer(5), null, 'nothing running');
s().startSetTimer(42, 10_000);
assert.deepEqual(JSON.parse((globalThis as any).__kv.get('active-workout')).state.setTimer, { setId: 42, startedAt: 10_000 });
assert.deepEqual(s().stopSetTimer(100_400), { setId: 42, seconds: 90 });
assert.equal(s().setTimer, null);
s().startSetTimer(43, 0);
s().setPosition(8, 0);
assert.deepEqual([s().restStartedAt, s().setTimer], [null, null], 'another session starts clean');
s().startSetTimer(44, 0);
s().clear();
assert.equal(s().setTimer, null, 'clear stops the stopwatch');
