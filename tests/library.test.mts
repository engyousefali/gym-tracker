// Programs, day templates and the exercise library (screen 8).
import assert from 'node:assert/strict';

import { db, load, raw } from './harness.mts';

const { seedIfEmpty } = await load('db/seed');
const L = await load('db/library');
const w = await load('db/workout');
seedIfEmpty(db);

const pid = L.createProgram('  Push / Pull / Legs ');
assert.equal(w.getProgram(pid).name, 'Push / Pull / Legs', 'trimmed');
assert.throws(() => L.createProgram('   '), /اكتب اسم/);
const push = L.addDay(pid, 'Push');
const pull = L.addDay(pid, 'Pull');
const legs = L.addDay(pid, 'Legs');
L.moveDay(pid, legs, -1);
L.moveDay(pid, push, -1); // already first: no-op
assert.deepEqual(L.getProgramDays(pid).map((d: any) => d.name), ['Push', 'Legs', 'Pull']);
L.renameDay(pull, 'Pull day');
assert.deepEqual([L.getDayTemplate(pull).name, L.getDayTemplate(pull).programName], ['Pull day', 'Push / Pull / Legs']);

const id = (n: string) => w.getLibrary().find((e: any) => e.name === n).id;
L.addTemplateExercise(push, id('صدر مستوي'));
L.addTemplateExercise(push, id('ضغط كتف'));
L.addTemplateExercise(push, id('تراي'));
L.moveTemplateExercise(push, L.getTemplateExercises(push)[2].id, -1);
assert.deepEqual(L.getTemplateExercises(push).map((e: any) => e.name), ['صدر مستوي', 'تراي', 'ضغط كتف']);

// A workout copies the template; editing the template later leaves it alone.
const sid = w.startSession({ dayTemplateId: push, date: '2026-11-13' });
const se = w.getSessionExercises(sid);
w.ensureVariant(se[0].id);
w.updateSet(w.addSet(se[0].id), { weight: 20, reps: 10 });
w.finishSession(sid);
L.removeTemplateExercise(L.getTemplateExercises(push)[0].id);
assert.equal(w.getSessionExercises(sid).length, 3, 'history untouched by a template edit');

const ex = L.createExercise(' رفرفة أمامي ', 'كتف');
assert.throws(() => L.createExercise('رفرفة أمامي', ''), /بنفس الاسم/);
assert.throws(() => L.updateExercise(ex, 'صدر مستوي', 'كتف'), /بنفس الاسم/);
L.updateExercise(ex, 'رفرفة أمامية', '');
const libRow = L.getLibraryExercises().find((e: any) => e.id === ex);
assert.deepEqual([libRow.muscle, libRow.kind], [null, 'reps']);
L.createVariant(ex, 'دمبل', 'kg');
L.createVariant(ex, 'كابل', 'plates');
assert.throws(() => L.createVariant(ex, 'دمبل', 'kg'), /موجودة/);
const vs = L.getExerciseVariants(ex);
L.setVariantDefaultUnit(vs[0].id, 'plates');
L.renameVariant(vs[0].id, 'دمبلز');
assert.deepEqual([L.getExerciseVariants(ex)[0].equipment, L.getExerciseVariants(ex)[0].defaultUnit], ['دمبلز', 'plates']);
L.deleteVariant(vs[1].id);
assert.equal(L.getExerciseVariants(ex).length, 1);

const flat = L.getLibraryExercises().find((e: any) => e.name === 'صدر مستوي');
assert.equal(flat.uses, 1);
assert.throws(() => L.deleteExercise(flat.id), /متسجّل/, 'logged exercises cannot be deleted');
assert.throws(() => L.deleteVariant(L.getExerciseVariants(flat.id).find((v: any) => v.uses).id), /متسجّل/);
L.addTemplateExercise(legs, ex);
L.deleteExercise(ex);
assert.equal(L.getTemplateExercises(legs).length, 0, 'an unused exercise leaves the templates too');

L.deleteProgram(pid);
const s = w.getSession(sid);
assert.deepEqual([s.dayName, s.dayTemplateId], ['Push', null], 'deleting a program keeps the history');
assert.equal(raw.prepare('PRAGMA foreign_key_check').all().length, 0);
