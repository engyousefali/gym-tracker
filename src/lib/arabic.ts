type Forms = { one: string; two: string; few: string; many: string };

/** Arabic count phrase: 1 → one, 2 → two, 3–10 → "n few", otherwise "n many". */
export function countAr(n: number, forms: Forms): string {
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  if (n >= 3 && n <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many}`;
}

export const EXERCISES: Forms = { one: 'تمرين واحد', two: 'تمرينين', few: 'تمارين', many: 'تمرين' };
export const DAYS: Forms = { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' };
export const TOOLS: Forms = { one: 'أداة واحدة', two: 'أداتين', few: 'أدوات', many: 'أداة' };
export const TIMES: Forms = { one: 'مرة واحدة', two: 'مرتين', few: 'مرات', many: 'مرة' };
export const REPS: Forms = { one: 'عدة واحدة', two: 'عدتين', few: 'عدات', many: 'عدة' };
export const SETS: Forms = { one: 'مجموعة واحدة', two: 'مجموعتين', few: 'مجموعات', many: 'مجموعة' };
