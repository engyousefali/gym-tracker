import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BarChart } from '@/components/charts';
import { Screen, ScreenHeader } from '@/components/Screen';
import { getExercisesWithHistory, getMonthlyWorkoutDays } from '@/db/progress';
import { useDbQuery } from '@/db/useDbQuery';
import { monthlyDays } from '@/features/progress/stats';
import { countAr, DAYS, TIMES } from '@/lib/arabic';
import { monthNameAr, relativeDateAr } from '@/lib/date';
import { colors } from '@/theme';

export default function ProgressScreen() {
  const months = useDbQuery(() => monthlyDays(getMonthlyWorkoutDays(), 6), []);
  const list = useDbQuery(() => getExercisesWithHistory(), []);
  const thisMonth = months[months.length - 1].days;

  return (
    <Screen>
      <ScreenHeader title="التقدّم" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <AppText size={13} color={colors.muted}>
            أيام التمرين في الشهر
          </AppText>
          <AppText weight="extrabold" size={22}>
            الشهر ده: {thisMonth ? countAr(thisMonth, DAYS) : 'لسه مفيش'}
          </AppText>
          <BarChart bars={months.map((m) => ({ label: monthNameAr(m.month), value: m.days }))} />
        </View>

        <AppText weight="extrabold" size={17}>
          التمارين
        </AppText>
        {list.length === 0 ? (
          <AppText size={14} color={colors.muted}>
            أول ما تخلّص تمرين، هتلاقي تقدّمك هنا.
          </AppText>
        ) : (
          list.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/progress/[exerciseId]', params: { exerciseId: e.id } })}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <View style={styles.grow}>
                <AppText weight="bold" size={16}>
                  {e.name}
                </AppText>
                <AppText size={12} color={colors.muted}>
                  {[e.muscle, `اتلعب ${countAr(e.sessionCount, TIMES)}`, e.lastDate ? `آخر مرة ${relativeDateAr(e.lastDate)}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 10,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    marginBottom: 8,
  },
  item: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  pressed: {
    borderColor: colors.accent,
  },
  grow: {
    flex: 1,
  },
});
