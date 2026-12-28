import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ExercisePickerSheet, NEW_EXERCISE_FIELDS } from '@/components/ExercisePickerSheet';
import { PromptModal } from '@/components/PromptModal';
import { ReorderRow } from '@/components/ReorderRow';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import { createExercise } from '@/db/library';
import type { ExerciseKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import {
  addExerciseToSession,
  getLibrary,
  getSession,
  getSessionExercises,
  moveSessionExercise,
  removeSessionExercise,
} from '@/db/workout';
import { countAr, EXERCISES } from '@/lib/arabic';
import { relativeDateAr } from '@/lib/date';
import { colors } from '@/theme';

export default function TodayScreen() {
  const { sessionId: param } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(param);
  const session = useDbQuery(() => getSession(sessionId), [sessionId]);
  const list = useDbQuery(() => getSessionExercises(sessionId), [sessionId]);
  const library = useDbQuery(() => getLibrary(), []);
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);

  if (!session) {
    return (
      <Screen>
        <ScreenHeader title="التمرين مش موجود" />
      </Screen>
    );
  }

  // Opened from history: same list editing, applied to that finished session only.
  const editing = session.endedAt != null;
  const inList = new Set(list.map((e) => e.exerciseId));
  const addable = library.filter((e) => !inList.has(e.id));

  return (
    <Screen>
      <ScreenHeader
        title={session.dayName ?? 'تمرين'}
        subtitle={`${relativeDateAr(session.date)} · ${countAr(list.length, EXERCISES)}`}
      />

      <View style={styles.hint}>
        <AppText size={13} color={colors.textSecondary}>
          {editing ? 'رتّب أو شيل أو ضيف. التعديل على التمرين ده بس.' : 'رتّب أو شيل أو ضيف. التعديل للنهاردة بس.'}
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {list.map((ex, i) => (
          <ReorderRow
            key={ex.id}
            index={i}
            count={list.length}
            title={ex.name}
            subtitle={ex.muscle}
            onMove={(d) => moveSessionExercise(sessionId, ex.id, d)}
            onRemove={() => removeSessionExercise(ex.id)}
            removeLabel="شيل التمرين"
          />
        ))}

        <Button label="+ إضافة تمرين" variant="dashed" size="md" onPress={() => setAdding(true)} />
      </ScrollView>

      <BottomBar>
        <Button
          label={editing ? 'عدّل المجموعات' : session.source === 'live' ? 'ابدأ التمرين' : 'ابدأ التسجيل'}
          style={styles.grow}
          disabled={list.length === 0}
          onPress={() => router.push({ pathname: '/workout/log', params: { sessionId } })}
        />
      </BottomBar>

      <ExercisePickerSheet
        visible={adding}
        title={editing ? 'ضيف تمرين' : 'ضيف تمرين للنهاردة'}
        options={addable}
        onPick={(exerciseId) => {
          addExerciseToSession(sessionId, exerciseId);
          setAdding(false);
        }}
        onClose={() => setAdding(false)}
        onCreateNew={() => {
          setAdding(false);
          setCreating(true);
        }}
      />
      {/* A new exercise goes into the library (for next time) and into this session only, not the template. */}
      <PromptModal
        visible={creating}
        title="تمرين جديد"
        fields={NEW_EXERCISE_FIELDS}
        submitLabel="ضيفه"
        onClose={() => setCreating(false)}
        onSubmit={({ name, muscle, kind }) =>
          addExerciseToSession(sessionId, createExercise(name, muscle, kind as ExerciseKind))
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface2,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 8,
  },
  grow: {
    flex: 1,
  },
});
