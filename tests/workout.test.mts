// Seed → start a session from the template → today-only edits → log sets → finish → history → delete.
import assert from 'node:assert/strict';

import { count, db, load, raw } from './harness.mts';

const { seedIfEmpty } = await load('db/seed');
const w = await load('db/workout');

seedIfEmpty(db);
seedIfEmpty(db); // a second run must do nothing
assert.equal(count('exercises'), 17);
assert.equal(count('programs'), 1);
assert.equal(count('template_exercises'), 16);
const plates = raw.prepare(`select equipment from variants where default_unit = 'plates'`).all().map((r: any) => r.equipment);
assert.ok(plates.length === 9 && plates.every((e: string) => e.includes('كابل')), 'cable variants default to plates');

const [program] = w.getPrograms();
assert.deepEqual(program.days.map((d: any) => d.exerciseCount), [10, 6], 'per-day exercise counts');
const [front] = w.getDays(program.id);
assert.equal(front.name, 'أماميات');

const sid = w.startSession({ dayTemplateId: front.id, date: '2026-11-13' });
const list = w.getSessionExercises(sid);
assert.equal(list.length, 10, 'template copied');
w.removeSessionExercise(list[9].id);
w.moveSessionExercise(sid, list[1].id, -1);
assert.equal(count('template_exercises'), 16, 'template untouched by today edits');
assert.equal(w.getSessionExercises(sid)[0].id, list[1].id, 'reordered');

const first = w.getSessionExercises(sid)[0];
w.ensureVariant(first.id);
const se = w.getSessionExercise(first.id);
assert.ok(se.variantId, 'equipment pre-selected');
assert.equal(se.kind, 'reps');
const s1 = w.addSet(first.id, null);
w.updateSet(s1, { weight: 24, reps: 10 });
w.addSet(first.id, 90); // copies 24 × 10, rest 90s
const s3 = w.addSet(first.id, 60); // emptied below → removed on finish
w.updateSet(s3, { weight: null, reps: null });
const s4 = w.addSet(first.id, 75);
w.updateSet(s4, { weight: 22, reps: 8 });
assert.equal(w.getOpenSession().id, sid);

w.finishSession(sid);
const detail = w.getSessionDetail(sid);
const logged = detail.exercises.find((e: any) => e.id === first.id);
assert.deepEqual(
  logged.sets.map((s: any) => [s.setNumber, s.weight, s.reps, s.restSeconds]),
  [[1, 24, 10, null], [2, 24, 10, 90], [3, 22, 8, 75]],
  'empty set dropped, the rest renumbered',
);
assert.deepEqual([detail.exerciseCount, detail.setCount], [1, 3]);
assert.ok(detail.session.endedAt && detail.session.durationSeconds != null);
assert.equal(w.getOpenSession(), undefined, 'no open session after finishing');

const [h] = w.getHistory();
assert.deepEqual([h.id, h.exerciseCount, h.setCount], [sid, 1, 3]);
const home = w.getLastFinishedSession();
assert.deepEqual([home.id, home.exerciseCount, home.setCount], [sid, 1, 3], 'home "last workout" card');
assert.equal(w.getLastPerformance(se.variantId, -1).sets.length, 3, '"last time" for the next workout');

// The next workout pre-selects the equipment used last time.
const sid2 = w.startSession({ dayTemplateId: front.id, date: '2026-11-14' });
const again = w.getSessionExercises(sid2).find((e: any) => e.exerciseId === first.exerciseId);
w.ensureVariant(again.id);
assert.equal(w.getSessionExercise(again.id).variantId, se.variantId);
w.discardSession(sid2);

w.discardSession(sid);
assert.equal(count('sessions') + count('session_exercises') + count('sets'), 0, 'delete cascades');
