// CSV parsing and import, then a JSON backup round trip.
import assert from 'node:assert/strict';

import { count, db, load, raw } from './harness.mts';

const { seedIfEmpty } = await load('db/seed');
const { parseCsv, parseWorkoutCsv } = await load('features/import/csv');
const { importWorkouts } = await load('db/importCsv');
const backup = await load('db/backup');
const w = await load('db/workout');
const { parseNumber, parseDuration } = await load('lib/number');

// --- number parsing ---
assert.deepEqual(['24', '٢٢٫٥', '22,5', '', 'abc', ' ١٠ '].map(parseNumber), [24, 22.5, 22.5, null, null, 10]);
assert.deepEqual(['1:30', '90', '١:٠٥', '1:02:05', '1:75', '', 'x'].map(parseDuration), [90, 90, 65, 3725, null, null, null]);

// --- CSV parsing ---
assert.deepEqual(parseCsv('﻿a,"b ""q"", c",d\r\n1,2,3\n'), [['a', 'b "q", c', 'd'], ['1', '2', '3']]);
assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']], 'semicolon separator');

const csv = `date,day,exercise,equipment,set,weight,unit,reps
2025-03-01,أماميات,صدر مستوي,بار,1,50,kg,10
2025-03-01,أماميات,صدر مستوي,بار,2,50,kg,8
2025-03-03,خلفيات,تجديف,كابل,1,7,plates,12
2025-03-03,خلفيات,تجديف,كابل,2,٧٫٥,بلاطة,10
2025-03-03,خلفيات,بوش أب,,,,,"20"
2025-02-30,أماميات,صدر مستوي,بار,1,50,kg,10
2025-03-04,أماميات,صدر مستوي,بار,1,50,lbs,10
2025-03-04,أماميات,,بار,1,50,kg,10
2025-03-05,أماميات,سكوات,بار,1,,kg,
2025-03-06,خلفيات,,,,,,
`;
const parsed = parseWorkoutCsv(csv);
assert.deepEqual(parsed.errors.map((e: any) => e.line), [7, 8, 9], 'bad date, unknown unit, numbers without a name');
assert.equal(parsed.rows.length, 7);
assert.deepEqual([parsed.rows[3].weight, parsed.rows[3].unit], [7.5, 'plates']);
assert.equal(parseWorkoutCsv('foo,bar\n1,2').errors[0].line, 1, 'missing columns');

// --- import ---
seedIfEmpty(db);
const exercisesBefore = count('exercises');
const r = importWorkouts(parsed.rows);
assert.deepEqual([r.sessions, r.sets], [4, 5]);
assert.deepEqual(r.newExercises, ['بوش أب']);
assert.equal(count('exercises'), exercisesBefore + 1);
const hist = w.getHistory();
assert.deepEqual(hist.map((h: any) => [h.date, h.source, h.setCount]), [
  ['2025-03-06', 'imported', 0], // day only
  ['2025-03-05', 'imported', 0], // exercise without numbers
  ['2025-03-03', 'imported', 3],
  ['2025-03-01', 'imported', 2],
]);
assert.deepEqual(w.getSessionDetail(hist[0].id).exercises, [], 'a day-only row adds no exercise');
assert.deepEqual(w.getSessionDetail(hist[1].id).exercises.map((e: any) => [e.name, e.sets.length]), [['سكوات', 0]]);
const front = w.getSessionDetail(hist[3].id);
assert.ok(front.session.dayTemplateId != null, 'linked to the seeded day template by name');
assert.deepEqual(front.exercises[0].sets.map((s: any) => [s.setNumber, s.weight, s.reps]), [[1, 50, 10], [2, 50, 8]]);
assert.deepEqual(
  w.getSessionDetail(hist[2].id).exercises.map((e: any) => [e.name, e.equipment, e.unit]),
  [['تجديف', 'كابل', 'plates'], ['بوش أب', null, 'kg']],
);
const bar = raw.prepare(`select v.id from variants v join exercises e on e.id = v.exercise_id where e.name = 'صدر مستوي' and v.equipment = 'بار'`).get() as any;
assert.equal(w.getLastPerformance(bar.id, -1).date, '2025-03-01', '"last time" sees imported history');
const again = importWorkouts(parsed.rows);
assert.deepEqual([again.sessions, again.skipped.length], [0, 4], 're-import adds nothing');

// --- backup round trip ---
const snap = backup.buildBackup();
const valid = backup.validateBackup(JSON.parse(JSON.stringify(snap)));
assert.deepEqual(backup.backupSummary(valid), { sessions: 4, sets: 5, exercises: exercisesBefore + 1 });
w.discardSession(hist[2].id);
raw.exec(`insert into exercises (name) values ('حاجة هتتمسح')`);
backup.restoreBackup(valid);
assert.deepEqual(backup.buildBackup().tables, snap.tables, 'restore gives back exactly the exported data');
assert.equal(raw.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact');
assert.throws(() => backup.validateBackup({ app: 'x' }), /مش نسخة/);
assert.throws(() => backup.validateBackup({ ...valid, schemaVersion: 99 }), /أحدث/);
const bad = JSON.parse(JSON.stringify(snap));
bad.tables.sets.push({ id: 99999, sessionExerciseId: 123456, setNumber: 1 });
assert.throws(() => backup.restoreBackup(bad));
assert.deepEqual(backup.buildBackup().tables, snap.tables, 'a failed restore rolls back');
