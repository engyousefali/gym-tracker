import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { localDate } from '@/lib/date';
import { colors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './Button';
import { Chevron } from './Icon';

// Weeks start on Saturday (Egypt). In the RTL screen the first column sits on the right.
const WEEKDAYS = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  /** Latest selectable date (default: today). Back-dated workouts can't be in the future. */
  max?: string;
};

/** Month grid date picker, no native dependency. */
export function DatePicker({ value, onChange, max = localDate() }: Props) {
  const [year, setYear] = useState(() => Number(value.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(value.slice(5, 7)) - 1);

  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 1) % 7; // Sat = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  const canGoNext = localDate(new Date(year, month + 1, 1)) <= max;

  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <IconButton label="الشهر اللي فات" filled={false} onPress={() => shift(-1)}>
          <Chevron direction="right" />
        </IconButton>
        <AppText weight="bold" size={16}>
          {MONTHS[month]} {year}
        </AppText>
        <IconButton label="الشهر الجاي" filled={false} disabled={!canGoNext} onPress={() => shift(1)}>
          <Chevron direction="left" />
        </IconButton>
      </View>

      <View style={styles.row}>
        {WEEKDAYS.map((d) => (
          <View key={d} style={styles.cell}>
            <AppText size={11} color={colors.muted}>
              {d}
            </AppText>
          </View>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={styles.row}>
          {cells.slice(w * 7, w * 7 + 7).map((day, i) => {
            if (day == null) return <View key={i} style={styles.cell} />;
            const date = localDate(new Date(year, month, day));
            const selected = date === value;
            const disabled = date > max;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={`${day} ${MONTHS[month]}`}
                disabled={disabled}
                onPress={() => onChange(date)}
                style={styles.cell}
              >
                <View style={[styles.day, selected && styles.daySelected]}>
                  <AppText
                    weight={selected ? 'extrabold' : 'regular'}
                    size={15}
                    color={selected ? colors.onAccent : disabled ? colors.border : colors.text}
                  >
                    {day}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: colors.accent,
  },
});
