import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Screen, ScreenHeader } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { getDays, getProgram, startSession } from '@/db/workout';
import { countAr, EXERCISES } from '@/lib/arabic';
import { relativeDateAr } from '@/lib/date';
import { colors } from '@/theme';

export default function DaysScreen() {
  const { programId, date } = useLocalSearchParams<{ programId: string; date?: string }>();
  const id = Number(programId);
  const program = useDbQuery(() => getProgram(id), [id]);
  const days = useDbQuery(() => getDays(id), [id]);

  const pickDay = (dayTemplateId: number) => {
    // A date means a back-dated workout: source 'manual', no rest timer.
    const sessionId = date ? startSession({ dayTemplateId, date, source: 'manual' }) : startSession({ dayTemplateId });
    // The session now exists, so "back" from today's list goes home (where it can be resumed or cancelled).
    router.dismissAll();
    router.push({ pathname: '/workout/today', params: { sessionId } });
  };

  return (
    <Screen>
      <ScreenHeader
        title={date ? `لعبت إيه ${relativeDateAr(date)}؟` : 'هتلعب إيه النهاردة؟'}
        subtitle={program?.name}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {days.map((d) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            onPress={() => pickDay(d.id)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <AppText weight="extrabold" size={26}>
              {d.name}
            </AppText>
            {d.muscles.length ? (
              <AppText size={15} color={colors.textSecondary}>
                {d.muscles.join(' · ')}
              </AppText>
            ) : null}
            <AppText size={13} color={colors.muted}>
              {countAr(d.exerciseCount, EXERCISES)}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingVertical: 22,
    paddingHorizontal: 18,
    gap: 2,
  },
  pressed: {
    borderColor: colors.accent,
  },
});
