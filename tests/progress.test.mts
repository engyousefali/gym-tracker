// Progress: pure stats (Epley, PRs, months) and the queries behind the progress screens.
import assert from 'node:assert/strict';

import { db, load } from './harness.mts';

const { seedIfEmpty } = await load('db/seed');
const { parseWorkoutCsv } = await load('features/import/csv');
const { importWorkouts } = await load('db/importCsv');
const stats = await load('features/progress/stats');
const p = await load('db/progress');
const w = await load('db/workout');

// --- pure stats ---
assert.equal(stats.epley(100, 10), 100 * (1 + 10 / 30));
const pts = stats.toPoints(
  [
    { sessionId: 2, date: '2026-01-10', sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 10 }, { weight: 50, reps: 12 }] },
    { sessionId: 1, date: '2026-01-03', sets: [{ weight: 55, reps: 10 }, { weight: null, reps: 15 }] },
  ],
  'kg',
);
assert.deepEqual(pts.map((x: any) => [x.date, x.maxWeight, x.repsAtMax, x.maxReps]), [
  ['2026-01-03', 55, 10, 15],
  ['2026-01-10', 60, 10, 12],
]);
assert.equal(Math.round(pts[1].e1rm * 100) / 100, 80, '60 × (1 + 10/30) = 80');
assert.equal(stats.toPoints([{ sessionId: 1, date: '2026-01-01', sets: [{ weight: 7, reps: 12 }] }], 'plates')[0].e1rm, null, 'no 1RM for plates');
const prs = stats.personalRecords(pts);
assert.deepEqual([prs.weight.value, prs.weight.detail, prs.weight.date, prs.reps.value], [60, 10, '2026-01-10', 15]);
const months = stats.monthlyDays([{ month: '2026-10', days: 3 }, { month: '2026-11', days: 5 }], 3, new Date(2026, 10, 13));
assert.deepEqual(months.map((m: any) => `${m.month}:${m.days}`), ['2026-09:0', '2026-10:3', '2026-11:5']);
assert.deepEqual(stats.monthlyDays([], 3, new Date(2026, 0, 5)).map((m: any) => m.month), ['2025-11', '2025-12', '2026-01']);

// --- queries ---
seedIfEmpty(db);
importWorkouts(
  parseWorkoutCsv(`date,day,exercise,equipment,set,weight,unit,reps
2026-10-01,خلفيات,تجديف,بار,1,50,kg,10
2026-10-01,خلفيات,تجديف,كابل,1,7,plates,12
2026-10-08,خلفيات,تجديف,بار,1,55,kg,8
2026-10-08,خلفيات,تجديف,كابل,1,30,kg,12
2026-11-02,خلفيات,عقلة حرة,,1,,,9
`).rows,
);
const back = w.getDays(w.getPrograms()[0].id)[1];
const sid = w.startSession({ dayTemplateId: back.id, date: '2026-11-13' });
const row = w.getSessionExercises(sid).find((e: any) => e.name === 'تجديف');
w.selectVariant(row.id, w.getVariants(row.exerciseId).find((v: any) => v.equipment === 'بار').id);
w.updateSet(w.addSet(row.id), { weight: 60, reps: 6 });
assert.equal(p.getExerciseSeries(row.exerciseId)[0].sessions.length, 2, 'an unfinished session does not count yet');
w.finishSession(sid);

assert.deepEqual(Object.fromEntries(p.getMonthlyWorkoutDays().map((m: any) => [m.month, m.days])), { '2026-10': 2, '2026-11': 2 });
assert.deepEqual(p.getExercisesWithHistory().map((e: any) => [e.name, e.sessionCount, e.lastDate]), [
  ['تجديف', 3, '2026-11-13'],
  ['عقلة حرة', 1, '2026-11-02'],
]);
const series = p.getExerciseSeries(row.exerciseId);
assert.deepEqual(series.map((s: any) => [s.equipment, s.unit, s.sessions.length]), [
  ['بار', 'kg', 3],
  ['كابل', 'plates', 1],
  ['كابل', 'kg', 1],
], 'split by equipment AND unit, most used first');
assert.deepEqual(stats.toPoints(series[0].sessions, 'kg').map((x: any) => x.maxWeight), [50, 55, 60]);
