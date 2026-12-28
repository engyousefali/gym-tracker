// Timed exercises (cardio, plank): kind on the exercise, duration on the set, "last time", progress.
import assert from 'node:assert/strict';

import { db, load } from './harness.mts';

const { seedIfEmpty } = await load('db/seed');
const L = await load('db/library');
const w = await load('db/workout');
const p = await load('db/progress');
const stats = await load('features/progress/stats');
seedIfEmpty(db);

const plank = L.createExercise('بلانك', 'بطن', 'time');
const run = L.createExercise('جري', 'كارديو', 'time');
L.createVariant(run, 'مشاية', 'kg');
assert.equal(L.getLibraryExercises().find((e: any) => e.id === plank).kind, 'time');

const day = w.getDays(w.getPrograms()[0].id)[0];
const log = (date: string, plankSecs: number[], runSecs: number[]) => {
  const sid = w.startSession({ dayTemplateId: day.id, date });
  w.addExerciseToSession(sid, plank);
  w.addExerciseToSession(sid, run);
  const rows = w.getSessionExercises(sid);
  const pRow = rows.find((e: any) => e.exerciseId === plank);
  const rRow = rows.find((e: any) => e.exerciseId === run);
  w.ensureVariant(pRow.id); // no equipment: stays null
  w.ensureVariant(rRow.id);
  assert.equal(w.getSessionExercise(pRow.id).kind, 'time');
  for (const secs of plankSecs) w.updateSet(w.addSet(pRow.id), { durationSeconds: secs });
  for (const secs of runSecs) w.updateSet(w.addSet(rRow.id), { durationSeconds: secs });
  w.addSet(pRow.id); // a stopwatch never started: empty, dropped on finish
  return { sid, pRow, rRow };
};

const a = log('2026-12-01', [45, 60], [900]);
assert.equal(w.getSessionExercise(a.pRow.id).variantId, null, 'plank has no equipment');
w.finishSession(a.sid);
const plankSets = w.getSets(a.pRow.id);
assert.deepEqual(plankSets.map((s: any) => [s.setNumber, s.durationSeconds]), [[1, 45], [2, 60]], 'timed sets kept, empty one dropped');

// "Last time" works for an exercise without equipment too.
const b = log('2026-12-05', [75], [1200]);
const lastPlank = w.getLastPerformance(null, b.sid, plank);
assert.deepEqual([lastPlank.date, lastPlank.sets.map((s: any) => s.durationSeconds)], ['2026-12-01', [45, 60]]);
const lastRun = w.getLastPerformance(w.getSessionExercise(b.rRow.id).variantId, b.sid);
assert.deepEqual(lastRun.sets.map((s: any) => s.durationSeconds), [900]);
w.finishSession(b.sid);

// Summary/history data and progress.
const detail = w.getSessionDetail(b.sid);
assert.equal(detail.setCount, 2);
const series = p.getExerciseSeries(plank);
assert.deepEqual(series.map((s: any) => [s.equipment, s.sessions.length]), [[null, 2]]);
const pts = stats.toPoints(series[0].sessions, series[0].unit);
assert.deepEqual(pts.map((x: any) => [x.date, x.maxDuration, x.maxWeight]), [['2026-12-01', 60, null], ['2026-12-05', 75, null]]);
const prs = stats.personalRecords(pts);
assert.deepEqual([prs.duration.value, prs.duration.date, prs.weight], [75, '2026-12-05', null]);
assert.ok(p.getExercisesWithHistory().some((e: any) => e.id === plank), 'listed in progress');

// Switching kind keeps the logged numbers.
L.setExerciseKind(plank, 'reps');
assert.equal(w.getSets(a.pRow.id)[1].durationSeconds, 60);
