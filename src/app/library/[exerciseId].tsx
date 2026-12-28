import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button, IconButton } from '@/components/Button';
import { UNIT_LABEL } from '@/components/ExerciseCard';
import { CloseIcon } from '@/components/Icon';
import { PromptModal } from '@/components/PromptModal';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import {
  createVariant,
  deleteExercise,
  deleteVariant,
  getExerciseVariants,
  renameVariant,
  setExerciseKind,
  setVariantDefaultUnit,
  updateExercise,
} from '@/db/library';
import { getExercise } from '@/db/progress';
import { EXERCISE_KINDS, UNITS, type ExerciseKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { countAr, TIMES } from '@/lib/arabic';
import { colors } from '@/theme';

const KIND_LABEL: Record<ExerciseKind, string> = { reps: 'وزن × عدات', time: 'وقت (كارديو / بلانك)' };

type Prompt = { kind: 'exercise' } | { kind: 'newVariant' } | { kind: 'renameVariant'; id: number; name: string };

const tryOrAlert = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    Alert.alert('مش هينفع', e instanceof Error ? e.message : String(e));
  }
};

/** One library exercise: name, muscle, and its equipment with each one's default unit. */
export default function LibraryExerciseScreen() {
  const { exerciseId: param } = useLocalSearchParams<{ exerciseId: string }>();
  const exerciseId = Number(param);
  const exercise = useDbQuery(() => getExercise(exerciseId), [exerciseId]);
  const options = useDbQuery(() => getExerciseVariants(exerciseId), [exerciseId]);
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  if (!exercise) {
    return (
      <Screen>
        <ScreenHeader title="التمرين مش موجود" />
      </Screen>
    );
  }

  const timed = exercise.kind === 'time';

  const confirmDeleteExercise = () =>
    Alert.alert(`تمسح "${exercise.name}"؟`, 'هيتشال من المكتبة ومن كل الأيام.', [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'امسح',
        style: 'destructive',
        onPress: () =>
          tryOrAlert(() => {
            deleteExercise(exerciseId);
            router.back();
          }),
      },
    ]);

  const confirmDeleteVariant = (id: number, name: string) =>
    Alert.alert(`تمسح أداة "${name}"؟`, undefined, [
      { text: 'لأ', style: 'cancel' },
      { text: 'امسح', style: 'destructive', onPress: () => tryOrAlert(() => deleteVariant(id)) },
    ]);

  return (
    <Screen>
      <ScreenHeader title={exercise.name} subtitle={exercise.muscle ?? undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText weight="extrabold" size={17}>
          بيتقاس بإيه؟
        </AppText>
        <View style={styles.kind} accessibilityRole="radiogroup" accessibilityLabel="بيتقاس بإيه؟">
          {EXERCISE_KINDS.map((k) => {
            const on = exercise.kind === k;
            return (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setExerciseKind(exerciseId, k)}
                style={[styles.kindBtn, on && styles.segOn]}
              >
                <AppText weight="bold" size={14} color={on ? colors.onAccent : colors.textSecondary}>
                  {KIND_LABEL[k]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText weight="extrabold" size={17} style={styles.sectionGap}>
          الأدوات
        </AppText>
        <AppText size={13} color={colors.muted}>
          {timed
            ? 'تمرين بالوقت: بتسجّل مدة كل مجموعة بالـ stopwatch، من غير وزن ولا وحدة.'
            : 'الوحدة هنا هي اللي بتتختار لوحدها لما تختار الأداة وانت بتتمرن. اللي اتسجّل قبل كده مش بيتغيّر.'}
        </AppText>

        {options.map((v) => (
          <View key={v.id} style={styles.variant}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="غيّر اسم الأداة"
              onPress={() => setPrompt({ kind: 'renameVariant', id: v.id, name: v.equipment })}
              style={styles.variantText}
            >
              <AppText weight="bold" size={16}>
                {v.equipment}
              </AppText>
              <AppText size={12} color={colors.muted}>
                {v.uses ? `اتلعب بيها ${countAr(v.uses, TIMES)}` : 'لسه ما اتلعبتش'}
              </AppText>
            </Pressable>
            {timed ? null : (
              <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel="الوحدة الافتراضية">
                {UNITS.map((u) => {
                  const on = v.defaultUnit === u;
                  return (
                    <Pressable
                      key={u}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setVariantDefaultUnit(v.id, u)}
                      style={[styles.segBtn, on && styles.segOn]}
                    >
                      <AppText weight="bold" size={13} color={on ? colors.onAccent : colors.textSecondary}>
                        {UNIT_LABEL[u]}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <IconButton label={`امسح ${v.equipment}`} onPress={() => confirmDeleteVariant(v.id, v.equipment)}>
              <CloseIcon size={14} />
            </IconButton>
          </View>
        ))}
        <Button label="+ أداة جديدة" variant="dashed" size="md" onPress={() => setPrompt({ kind: 'newVariant' })} />
      </ScrollView>

      <BottomBar>
        <Button label="تعديل الاسم والعضلة" variant="outline" style={styles.grow} onPress={() => setPrompt({ kind: 'exercise' })} />
        <Button label="امسح" variant="outline" onPress={confirmDeleteExercise} />
      </BottomBar>

      <PromptModal
        visible={prompt?.kind === 'exercise'}
        title="التمرين"
        fields={[
          { key: 'name', label: 'الاسم', initial: exercise.name },
          { key: 'muscle', label: 'العضلة', initial: exercise.muscle ?? '' },
        ]}
        onClose={() => setPrompt(null)}
        onSubmit={({ name, muscle }) => updateExercise(exerciseId, name, muscle)}
      />
      <PromptModal
        visible={prompt?.kind === 'newVariant'}
        title="أداة جديدة"
        fields={[{ key: 'name', label: 'اسم الأداة', placeholder: 'مثلاً: سميث' }]}
        submitLabel="ضيفها"
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => createVariant(exerciseId, name, name.includes('كابل') ? 'plates' : 'kg')}
      />
      <PromptModal
        visible={prompt?.kind === 'renameVariant'}
        title="اسم الأداة"
        fields={[{ key: 'name', label: 'الاسم', initial: prompt?.kind === 'renameVariant' ? prompt.name : '' }]}
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => prompt?.kind === 'renameVariant' && renameVariant(prompt.id, name)}
      />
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
  variant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  variantText: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 3,
  },
  segBtn: {
    minHeight: 38,
    minWidth: 52,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segOn: {
    backgroundColor: colors.accent,
  },
  kind: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 3,
  },
  kindBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionGap: {
    marginTop: 8,
  },
  grow: {
    flex: 1,
  },
});
