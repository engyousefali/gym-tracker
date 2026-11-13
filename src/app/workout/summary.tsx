import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ExerciseCard } from '@/components/ExerciseCard';
import { CheckIcon } from '@/components/Icon';
import { BottomBar, Screen } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { getSessionDetail } from '@/db/workout';
import { relativeDateAr } from '@/lib/date';
import { formatDuration } from '@/lib/number';
import { colors } from '@/theme';

export default function SummaryScreen() {
  const { sessionId: param } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(param);
  const detail = useDbQuery(() => getSessionDetail(sessionId), [sessionId]);

  if (!detail) return <Screen>{null}</Screen>;
  const { session } = detail;

  const stats = [
    { value: String(detail.exerciseCount), label: 'تمارين' },
    { value: String(detail.setCount), label: 'مجموعات' },
    {
      value: session.durationSeconds != null ? formatDuration(session.durationSeconds) : '—',
      label: 'المدة',
    },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.check}>
          <CheckIcon />
        </View>
        <View>
          <AppText weight="extrabold" size={30}>
            عاش يا بطل
          </AppText>
          <AppText size={15} color={colors.muted}>
            {session.dayName ?? 'تمرين'} · {relativeDateAr(session.date)}
          </AppText>
        </View>

        <View style={styles.stats}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <AppText weight="extrabold" size={26}>
                {s.value}
              </AppText>
              <AppText size={13} color={colors.muted}>
                {s.label}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.list}>
          {detail.exercises.map((e) => (
            <ExerciseCard key={e.id} name={e.name} equipment={e.equipment} unit={e.unit} sets={e.sets} />
          ))}
        </View>
      </ScrollView>

      <BottomBar>
        <Button label="رجوع للرئيسية" style={styles.grow} onPress={() => router.dismissAll()} />
      </BottomBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
    gap: 18,
  },
  check: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
  },
  list: {
    gap: 8,
  },
  grow: {
    flex: 1,
  },
});
