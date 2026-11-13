import { count } from 'drizzle-orm';

import type { Db } from './client';
import { dayTemplates, exercises, programs, templateExercises, variants, type Unit } from './schema';

// Cable equipment is counted in plates; listed explicitly rather than matched by name.
const PLATE_EQUIPMENT = new Set(['كابل', 'كابل حبل', 'كابل بار']);

type SeedExercise = { name: string; muscle: string; equipment: string[] };

// Exactly the default program from DOCUMENTATION.md ("النظام الافتراضي").
const FRONT: SeedExercise[] = [
  { name: 'صدر مستوي', muscle: 'صدر', equipment: ['بار', 'دمبل', 'ماكينة', 'سميث'] },
  { name: 'صدر عالي', muscle: 'صدر', equipment: ['بار', 'دمبل', 'ماكينة', 'سميث'] },
  { name: 'تفتيح صدر', muscle: 'صدر', equipment: ['دمبل', 'كابل', 'ماكينة'] },
  { name: 'ضغط كتف', muscle: 'كتف', equipment: ['بار', 'دمبل', 'ماكينة'] },
  { name: 'رفرفة جانبي', muscle: 'كتف', equipment: ['دمبل', 'كابل', 'ماكينة'] },
  { name: 'باي', muscle: 'باي', equipment: ['بار', 'دمبل', 'كابل', 'ماكينة'] },
  { name: 'هامر', muscle: 'باي', equipment: ['دمبل', 'كابل'] },
  { name: 'سكوات', muscle: 'رجل أمامي', equipment: ['بار', 'سميث', 'هاك'] },
  { name: 'ليج برس', muscle: 'رجل أمامي', equipment: ['ماكينة'] },
  { name: 'ليج إكستنشن', muscle: 'رجل أمامي', equipment: ['ماكينة'] },
];

const BACK: SeedExercise[] = [
  { name: 'سحب أمامي', muscle: 'ضهر', equipment: ['كابل', 'ماكينة', 'عقلة'] },
  { name: 'تجديف', muscle: 'ضهر', equipment: ['بار', 'دمبل', 'كابل', 'ماكينة'] },
  { name: 'ديدليفت روماني', muscle: 'رجل خلفي', equipment: ['بار', 'دمبل'] },
  { name: 'ليج كيرل', muscle: 'رجل خلفي', equipment: ['ماكينة نايم', 'ماكينة قاعد'] },
  { name: 'تراي', muscle: 'تراي', equipment: ['كابل حبل', 'كابل بار', 'فرنساوي', 'ديبس'] },
  { name: 'سواعد', muscle: 'سواعد', equipment: ['بار', 'دمبل'] },
];

// In the library only, not part of any day template.
const LIBRARY_ONLY: SeedExercise[] = [
  { name: 'رفرفة خلفي', muscle: 'كتف خلفي', equipment: ['دمبل', 'كابل', 'ماكينة'] },
];

const PROGRAM = {
  name: 'أماميات / خلفيات',
  days: [
    { name: 'أماميات', exercises: FRONT },
    { name: 'خلفيات', exercises: BACK },
  ],
};

function unitFor(equipment: string): Unit {
  return PLATE_EQUIPMENT.has(equipment) ? 'plates' : 'kg';
}

/** Inserts the default program. Does nothing unless the database is empty. */
export function seedIfEmpty(db: Db): void {
  const [{ programCount }] = db.select({ programCount: count() }).from(programs).all();
  const [{ exerciseCount }] = db.select({ exerciseCount: count() }).from(exercises).all();
  if (programCount > 0 || exerciseCount > 0) return;

  db.transaction((tx) => {
    const exerciseIds = new Map<string, number>();

    for (const ex of [...FRONT, ...BACK, ...LIBRARY_ONLY]) {
      const { id } = tx
        .insert(exercises)
        .values({ name: ex.name, muscle: ex.muscle })
        .returning({ id: exercises.id })
        .get();
      exerciseIds.set(ex.name, id);

      tx.insert(variants)
        .values(
          ex.equipment.map((equipment) => ({
            exerciseId: id,
            equipment,
            defaultUnit: unitFor(equipment),
          })),
        )
        .run();
    }

    const { id: programId } = tx
      .insert(programs)
      .values({ name: PROGRAM.name })
      .returning({ id: programs.id })
      .get();

    PROGRAM.days.forEach((day, dayIndex) => {
      const { id: dayTemplateId } = tx
        .insert(dayTemplates)
        .values({ programId, name: day.name, sortOrder: dayIndex })
        .returning({ id: dayTemplates.id })
        .get();

      tx.insert(templateExercises)
        .values(
          day.exercises.map((ex, i) => ({
            dayTemplateId,
            exerciseId: exerciseIds.get(ex.name)!,
            sortOrder: i,
          })),
        )
        .run();
    });
  });
}
