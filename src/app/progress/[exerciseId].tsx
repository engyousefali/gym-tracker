import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LineChart } from '@/components/charts';
import { UNIT_LABEL } from '@/components/ExerciseCard';
import { Screen, ScreenHeader } from '@/components/Screen';
import { getExercise, getExerciseSeries, type Series } from '@/db/progress';
import { useDbQuery } from '@/db/useDbQuery';
import { personalRecords, toPoints, type PersonalRecord, type ProgressPoint } from '@/features/progress/stats';
import { countAr, REPS } from '@/lib/arabic';
import { relativeDateAr, shortDateAr } from '@/lib/date';
import { formatDuration, formatNumber } from '@/lib/number';
import { colors } from '@/theme';

type Metric = 'weight' | 'e1rm' | 'reps' | 'time';
const METRIC_LABEL: Record<Metric, string> = {
  weight: 'أتقل وزن',
  e1rm: '1RM تقديري',
  reps: 'أكتر عدات',
  time: 'أطول وقت',
};

function seriesLabel(s: Series, byTime: boolean) {
  const equipment = s.equipment ?? 'من غير أداة';
  return byTime ? equipment : `${equipment} · ${UNIT_LABEL[s.unit]}`;
}

export default function ExerciseProgressScreen() {
  const { exerciseId: param } = useLocalSearchParams<{ exerciseId: string }>();
  const exerciseId = Number(param);
  const exercise = useDbQuery(() => getExercise(exerciseId), [exerciseId]);
  const series = useDbQuery(() => getExerciseSeries(exerciseId), [exerciseId]);

  const [seriesKey, setSeriesKey] = useState<string | null>(null);
  const [metricChoice, setMetric] = useState<Metric | null>(null);

  const current = series.find((s) => s.key === seriesKey) ?? series[0];
  if (!current) {
    return (
      <Screen>
        <ScreenHeader title={exercise?.name ?? 'تمرين'} subtitle="مفيش تسجيلات لسه" />
      </Screen>
    );
  }

  const byTime = exercise?.kind === 'time';
  const points = toPoints(current.sessions, current.unit);
  const hasWeight = points.some((p) => p.maxWeight != null);
  const hasDuration = points.some((p) => p.maxDuration != null);
  // Timed exercises chart their longest set. Never mix units: 1RM exists only for kg.
  const metrics: Metric[] = hasDuration
    ? ['time']
    : hasWeight
      ? current.unit === 'kg'
        ? ['weight', 'e1rm', 'reps']
        : ['weight', 'reps']
      : ['reps'];
  const metric = metricChoice && metrics.includes(metricChoice) ? metricChoice : metrics[0];
  const prs = personalRecords(points);

  const valueOf = (p: ProgressPoint) =>
    metric === 'time' ? p.maxDuration : metric === 'weight' ? p.maxWeight : metric === 'e1rm' ? p.e1rm : p.maxReps;
  const chartPoints = points
    .filter((p) => valueOf(p) != null)
    .map((p) => ({
      label: shortDateAr(p.date),
      value: valueOf(p)!,
      detail: metric === 'weight' && p.repsAtMax != null ? `× ${p.repsAtMax}` : undefined,
    }));
  const chartUnit = metric === 'time' ? '' : metric === 'reps' ? 'عدة' : UNIT_LABEL[current.unit];

  return (
    <Screen>
      <ScreenHeader title={exercise?.name ?? 'تمرين'} subtitle={exercise?.muscle ?? undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        {series.length > 1 ? (
          <View style={styles.chips}>
            {series.map((s) => (
              <Chip key={s.key} label={seriesLabel(s, byTime)} on={s.key === current.key} onPress={() => setSeriesKey(s.key)} />
            ))}
          </View>
        ) : (
          <AppText size={13} color={colors.muted}>
            {seriesLabel(current, byTime)}
          </AppText>
        )}

        <View style={styles.card}>
          {metrics.length > 1 ? (
            <View style={styles.segment} accessibilityRole="radiogroup">
              {metrics.map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: m === metric }}
                  onPress={() => setMetric(m)}
                  style={[styles.segBtn, m === metric && styles.segOn]}
                >
                  <AppText weight="bold" size={13} color={m === metric ? colors.onAccent : colors.textSecondary}>
                    {METRIC_LABEL[m]}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
          {chartPoints.length ? (
            <LineChart
              points={chartPoints}
              unitLabel={chartUnit}
              formatValue={metric === 'time' ? formatDuration : undefined}
            />
          ) : null}
          {metric === 'e1rm' ? (
            <AppText size={11} color={colors.muted}>
              1RM = الوزن × (1 + العدات ÷ 30)
            </AppText>
          ) : null}
        </View>

        <AppText weight="extrabold" size={17}>
          الأرقام القياسية
        </AppText>
        <View style={styles.prs}>
          {prs.weight ? (
            <PrTile
              label="أتقل وزن"
              value={`${formatNumber(prs.weight.value)} ${UNIT_LABEL[current.unit]}`}
              detail={prs.weight.detail != null ? `× ${prs.weight.detail}` : undefined}
              record={prs.weight}
            />
          ) : null}
          {current.unit === 'kg' && prs.e1rm ? (
            <PrTile label="1RM تقديري" value={`${formatNumber(Math.round(prs.e1rm.value * 10) / 10)} kg`} record={prs.e1rm} />
          ) : null}
          {prs.duration ? <PrTile label="أطول وقت" value={formatDuration(prs.duration.value)} record={prs.duration} /> : null}
          {prs.reps && !hasDuration ? (
            <PrTile label="أكتر عدات" value={countAr(prs.reps.value, REPS)} record={prs.reps} />
          ) : null}
        </View>

        <AppText weight="extrabold" size={17}>
          كل المرات
        </AppText>
        <View style={styles.table}>
          {[...points].reverse().map((p) => (
            <View key={p.sessionId} style={styles.tableRow}>
              <AppText size={13} color={colors.muted} style={styles.tableDate}>
                {shortDateAr(p.date)}
              </AppText>
              <AppText weight="bold" size={14} style={styles.grow}>
                {p.maxDuration != null
                  ? formatDuration(p.maxDuration)
                  : p.maxWeight != null
                    ? `${formatNumber(p.maxWeight)} ${UNIT_LABEL[current.unit]} × ${p.repsAtMax ?? '–'}`
                    : countAr(p.maxReps ?? 0, REPS)}
              </AppText>
              {p.e1rm != null ? (
                <AppText size={12} color={colors.muted}>
                  1RM {formatNumber(Math.round(p.e1rm))}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      <AppText weight={on ? 'extrabold' : 'semibold'} size={13} color={on ? colors.onAccent : colors.textSecondary}>
        {label}
      </AppText>
    </Pressable>
  );
}

function PrTile({ label, value, detail, record }: { label: string; value: string; detail?: string; record: PersonalRecord }) {
  return (
    <View style={styles.prTile}>
      <AppText size={12} color={colors.muted}>
        {label}
      </AppText>
      <AppText weight="extrabold" size={18}>
        {value}
        {detail ? ` ${detail}` : ''}
      </AppText>
      <AppText size={11} color={colors.muted}>
        {relativeDateAr(record.date)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 3,
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segOn: {
    backgroundColor: colors.accent,
  },
  prs: {
    flexDirection: 'row',
    gap: 8,
  },
  prTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 12,
  },
  table: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tableDate: {
    width: 80,
  },
  grow: {
    flex: 1,
  },
});
