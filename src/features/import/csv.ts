import type { Unit } from '@/db/schema';
import { parseNumber } from '@/lib/number';

/**
 * One set from the CSV (see DOCUMENTATION.md: date,day,exercise,equipment,set,weight,unit,reps).
 * A row without weight and reps only records that the exercise (or, without an exercise, the day) happened.
 */
export type ImportRow = {
  line: number;
  date: string; // YYYY-MM-DD
  day: string;
  exercise: string | null;
  equipment: string | null;
  setNumber: number | null; // null → numbered in file order
  weight: number | null;
  unit: Unit | null; // null → the equipment's default
  reps: number | null;
};

export type ImportError = { line: number; message: string };

/** Splits CSV text into rows of cells. Handles quotes, "" escapes, CRLF, a BOM, and , ; or tab separators. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = [',', ';', '\t'].reduce((best, s) =>
    firstLine.split(s).length > firstLine.split(best).length ? s : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && cell === '') {
      quoted = true;
    } else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim()));
}

const COLUMNS = ['date', 'day', 'exercise', 'equipment', 'set', 'weight', 'unit', 'reps'] as const;
type Column = (typeof COLUMNS)[number];

const UNIT_WORDS: Record<string, Unit> = {
  kg: 'kg',
  kgs: 'kg',
  'كجم': 'kg',
  'كيلو': 'kg',
  plate: 'plates',
  plates: 'plates',
  'بلاطة': 'plates',
  'بلاطات': 'plates',
};

function parseDate(text: string): string | null {
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Validates the workout CSV. Bad rows are reported by line number and skipped; good rows are returned. */
export function parseWorkoutCsv(text: string): { rows: ImportRow[]; errors: ImportError[] } {
  const table = parseCsv(text).filter((r) => r.some((c) => c !== ''));
  if (table.length === 0) return { rows: [], errors: [{ line: 1, message: 'الملف فاضي' }] };

  const header = table[0].map((h) => h.toLowerCase());
  const index = {} as Record<Column, number>;
  const missing = COLUMNS.filter((c) => {
    index[c] = header.indexOf(c);
    return index[c] < 0 && c !== 'equipment' && c !== 'set' && c !== 'unit';
  });
  if (missing.length) {
    return { rows: [], errors: [{ line: 1, message: `أعمدة ناقصة في أول سطر: ${missing.join(', ')}` }] };
  }

  const rows: ImportRow[] = [];
  const errors: ImportError[] = [];
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: Column) => (index[c] >= 0 ? (cells[index[c]] ?? '') : '');

    const date = parseDate(get('date'));
    if (!date) return errors.push({ line, message: `تاريخ غلط "${get('date')}" (لازم يكون زي 2025-03-01)` });
    const day = get('day');
    const exercise = get('exercise');
    if (!day) return errors.push({ line, message: 'اسم اليوم فاضي' });

    const unitText = get('unit').toLowerCase();
    const unit = unitText ? UNIT_WORDS[unitText] : null;
    if (unit === undefined) return errors.push({ line, message: `وحدة مش معروفة "${get('unit')}" (kg أو plates)` });

    const weight = parseNumber(get('weight'));
    const repsNum = parseNumber(get('reps'));
    const setNum = parseNumber(get('set'));
    if (get('weight') && weight == null) return errors.push({ line, message: `وزن غلط "${get('weight')}"` });
    if (get('reps') && repsNum == null) return errors.push({ line, message: `عدات غلط "${get('reps')}"` });
    if (!exercise && (weight != null || repsNum != null)) {
      return errors.push({ line, message: 'فيه وزن أو عدات من غير اسم تمرين' });
    }

    rows.push({
      line,
      date,
      day,
      exercise: exercise || null,
      equipment: exercise ? get('equipment') || null : null,
      setNumber: setNum != null && setNum >= 1 ? Math.round(setNum) : null,
      weight,
      unit,
      reps: repsNum == null ? null : Math.round(repsNum),
    });
  });
  return { rows, errors };
}
