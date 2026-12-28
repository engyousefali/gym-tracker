import { StyleSheet, View } from 'react-native';

import type { Unit, WorkoutSet } from '@/db/schema';
import { countAr, SETS } from '@/lib/arabic';
import { formatDuration, formatNumber } from '@/lib/number';
import { colors } from '@/theme';

import { AppText } from './AppText';

export const UNIT_LABEL: Record<Unit, string> = { kg: 'kg', plates: 'بلاطة' };

type Props = {
  name: string;
  equipment: string | null;
  unit: Unit;
  sets: WorkoutSet[];
  /** Show every set (history) instead of only the count (summary). */
  detailed?: boolean;
};

/** One exercise of a finished session: name, equipment, and its sets or their count. */
export function ExerciseCard({ name, equipment, unit, sets, detailed }: Props) {
  const skipped = sets.length === 0;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.title}>
          <AppText weight="bold" size={15}>
            {name}
          </AppText>
          {equipment ? (
            <AppText size={12} color={colors.muted}>
              {equipment}
            </AppText>
          ) : null}
        </View>
        <AppText size={13} color={skipped ? colors.muted : colors.textSecondary}>
          {skipped ? 'ماتلعبش' : countAr(sets.length, SETS)}
        </AppText>
      </View>

      {detailed && !skipped ? (
        <View style={styles.sets}>
          {sets.map((s) => (
            <View key={s.id} style={styles.setRow}>
              <AppText weight="extrabold" size={13} color={colors.muted} style={styles.setNum}>
                {s.setNumber}
              </AppText>
              <AppText weight="bold" size={15} style={styles.setMain}>
                {s.durationSeconds != null
                  ? formatDuration(s.durationSeconds)
                  : s.weight != null
                    ? `${formatNumber(s.weight)} ${UNIT_LABEL[unit]} × ${s.reps ?? '–'}`
                    : `${s.reps ?? '–'} عدة`}
              </AppText>
              {s.restSeconds != null ? (
                <AppText size={12} color={colors.muted}>
                  راحة {formatDuration(s.restSeconds)}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
  },
  sets: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    gap: 2,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 28,
  },
  setNum: {
    width: 20,
    textAlign: 'center',
  },
  setMain: {
    flex: 1,
  },
});
