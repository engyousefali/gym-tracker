import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ExercisePickerSheet, NEW_EXERCISE_FIELDS } from '@/components/ExercisePickerSheet';
import { PromptModal } from '@/components/PromptModal';
import { ReorderRow } from '@/components/ReorderRow';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import {
  addTemplateExercise,
  createExercise,
  deleteDay,
  getDayTemplate,
  getTemplateExercises,
  moveTemplateExercise,
  removeTemplateExercise,
  renameDay,
} from '@/db/library';
import type { ExerciseKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { getLibrary } from '@/db/workout';
import { colors } from '@/theme';

/** A day template: exercise names and order only (equipment, unit and sets are chosen while training). */
export default function DayTemplateScreen() {
  const { dayId: param } = useLocalSearchParams<{ dayId: string }>();
  const dayId = Number(param);
  const day = useDbQuery(() => getDayTemplate(dayId), [dayId]);
  const list = useDbQuery(() => getTemplateExercises(dayId), [dayId]);
  const library = useDbQuery(() => getLibrary(), []);
  const [picking, setPicking] = useState(false);
  const [prompt, setPrompt] = useState<'rename' | 'exercise' | null>(null);

  if (!day) {
    return (
      <Screen>
        <ScreenHeader title="اليوم مش موجود" />
      </Screen>
    );
  }

  const inList = new Set(list.map((e) => e.exerciseId));
  const addable = library.filter((e) => !inList.has(e.id));

  const confirmDelete = () =>
    Alert.alert(`تمسح يوم "${day.name}"؟`, 'السجل مش هيتأثر.', [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'امسح',
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteDay(dayId);
        },
      },
    ]);

  return (
    <Screen>
      <ScreenHeader title={day.name} subtitle={day.programName} />
      <View style={styles.hint}>
        <AppText size={13} color={colors.textSecondary}>
          ده القالب: أسماء التمارين وترتيبها بس. الأداة والمجموعات بتتحدد وانت بتتمرن.
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {list.map((ex, i) => (
          <ReorderRow
            key={ex.id}
            index={i}
            count={list.length}
            title={ex.name}
            subtitle={ex.muscle}
            onMove={(d) => moveTemplateExercise(dayId, ex.id, d)}
            onRemove={() => removeTemplateExercise(ex.id)}
            removeLabel={`شيل ${ex.name} من اليوم`}
          />
        ))}
        <Button label="+ إضافة تمرين" variant="dashed" size="md" onPress={() => setPicking(true)} />
      </ScrollView>

      <BottomBar>
        <Button label="غيّر الاسم" variant="outline" style={styles.grow} onPress={() => setPrompt('rename')} />
        <Button label="امسح اليوم" variant="outline" onPress={confirmDelete} />
      </BottomBar>

      <ExercisePickerSheet
        visible={picking}
        title={`ضيف تمرين لـ${day.name}`}
        options={addable}
        onPick={(exerciseId) => {
          addTemplateExercise(dayId, exerciseId);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
        onCreateNew={() => {
          setPicking(false);
          setPrompt('exercise');
        }}
      />
      <PromptModal
        visible={prompt === 'rename'}
        title="اسم اليوم"
        fields={[{ key: 'name', label: 'الاسم', initial: day.name }]}
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => renameDay(dayId, name)}
      />
      <PromptModal
        visible={prompt === 'exercise'}
        title="تمرين جديد"
        fields={NEW_EXERCISE_FIELDS}
        submitLabel="ضيفه"
        onClose={() => setPrompt(null)}
        onSubmit={({ name, muscle, kind }) => addTemplateExercise(dayId, createExercise(name, muscle, kind as ExerciseKind))}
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
