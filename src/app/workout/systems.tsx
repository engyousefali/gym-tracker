import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DatePicker } from '@/components/DatePicker';
import { Screen, ScreenHeader } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { getPrograms } from '@/db/workout';
import { countAr, DAYS, EXERCISES } from '@/lib/arabic';
import { formatDateAr, localDate } from '@/lib/date';
import { colors } from '@/theme';

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDate(d);
}

export default function SystemsScreen() {
  // mode=manual: a back-dated workout (same flow, a chosen date, no rest timer).
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const manual = mode === 'manual';
  const [date, setDate] = useState(yesterday);
  const programs = useDbQuery(() => getPrograms(), []);

  return (
    <Screen>
      <ScreenHeader
        title="اختار النظام"
        subtitle={manual ? `تمرين قديم · ${formatDateAr(date, true)}` : 'النهاردة'}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {manual ? (
          <View style={styles.section}>
            <AppText size={13} color={colors.muted}>
              اتمرنت إمتى؟
            </AppText>
            <DatePicker value={date} onChange={setDate} />
          </View>
        ) : null}

        {programs.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/workout/days',
                params: manual ? { programId: p.id, date } : { programId: p.id },
              })
            }
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <AppText weight="extrabold" size={20}>
              {p.name}
            </AppText>
            <AppText size={14} color={colors.muted}>
              {countAr(p.days.length, DAYS)} · {countAr(p.exerciseCount, EXERCISES)}
            </AppText>
            <View style={styles.tags}>
              {p.days.map((d) => (
                <View key={d.id} style={styles.tag}>
                  <AppText size={13}>{d.name}</AppText>
                </View>
              ))}
            </View>
          </Pressable>
        ))}
        <Button label="+ نظام جديد / تعديل الأنظمة" variant="dashed" size="md" onPress={() => router.push('/programs')} />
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
  section: {
    gap: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 18,
    gap: 6,
  },
  pressed: {
    borderColor: colors.accent,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: colors.surface2,
  },
});
