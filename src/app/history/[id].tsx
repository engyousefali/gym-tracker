import { router, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { ExerciseCard } from '@/components/ExerciseCard';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { discardSession, getSessionDetail } from '@/db/workout';
import { durationAr, formatDateAr } from '@/lib/date';

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const detail = useDbQuery(() => getSessionDetail(sessionId), [sessionId]);

  if (!detail) {
    return (
      <Screen>
        <ScreenHeader title="التمرين مش موجود" />
      </Screen>
    );
  }
  const { session } = detail;

  const confirmDelete = () =>
    Alert.alert('تمسح التمرين ده؟', 'هيتمسح من السجل بكل مجموعاته، ومش هينفع ترجّعه.', [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'امسح',
        style: 'destructive',
        onPress: () => {
          router.back();
          discardSession(sessionId);
        },
      },
    ]);

  const subtitle = [
    formatDateAr(session.date, true),
    session.durationSeconds != null ? durationAr(session.durationSeconds) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen>
      <ScreenHeader title={session.dayName ?? 'تمرين'} subtitle={subtitle} />
      <ScrollView contentContainerStyle={styles.content}>
        {detail.exercises.map((e) => (
          <ExerciseCard key={e.id} name={e.name} equipment={e.equipment} unit={e.unit} sets={e.sets} detailed />
        ))}
      </ScrollView>
      <BottomBar>
        <Button
          label="تعديل"
          style={styles.grow}
          onPress={() => router.push({ pathname: '/workout/today', params: { sessionId } })}
        />
        <Button label="امسح" variant="outline" onPress={confirmDelete} />
      </BottomBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 20,
    gap: 8,
  },
  grow: {
    flex: 1,
  },
});
