import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { NEW_EXERCISE_FIELDS } from '@/components/ExercisePickerSheet';
import { PromptModal } from '@/components/PromptModal';
import { Screen, ScreenHeader } from '@/components/Screen';
import { createExercise, createProgram, getLibraryExercises } from '@/db/library';
import type { ExerciseKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { getPrograms } from '@/db/workout';
import { countAr, DAYS, EXERCISES, TIMES, TOOLS } from '@/lib/arabic';
import { colors } from '@/theme';

type Tab = 'programs' | 'library';

/** Screen 8: templates (programs → days → exercise lists) and the exercise library. */
export default function ProgramsScreen() {
  const [tab, setTab] = useState<Tab>('programs');
  const [prompt, setPrompt] = useState<Tab | null>(null);
  const programs = useDbQuery(() => getPrograms(), []);
  const library = useDbQuery(() => getLibraryExercises(), []);

  // Library grouped by muscle, in the order muscles first appear.
  const groups = new Map<string, typeof library>();
  for (const e of library) {
    const key = e.muscle ?? 'من غير عضلة';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }

  return (
    <Screen>
      <ScreenHeader title="الأنظمة والمكتبة" subtitle="التعديل هنا بيأثر على كل المرات الجاية" />

      <View style={styles.tabs} accessibilityRole="tablist">
        {(['programs', 'library'] as const).map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            onPress={() => setTab(t)}
            style={[styles.tab, tab === t && styles.tabOn]}
          >
            <AppText weight="bold" size={14} color={tab === t ? colors.onAccent : colors.textSecondary}>
              {t === 'programs' ? 'الأنظمة' : 'المكتبة'}
            </AppText>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'programs' ? (
          <>
            {programs.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: p.id } })}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <AppText weight="extrabold" size={19}>
                  {p.name}
                </AppText>
                <AppText size={13} color={colors.muted}>
                  {countAr(p.days.length, DAYS)} · {countAr(p.exerciseCount, EXERCISES)}
                </AppText>
              </Pressable>
            ))}
            <Button label="+ نظام جديد" variant="dashed" size="md" onPress={() => setPrompt('programs')} />
          </>
        ) : (
          <>
            {[...groups].map(([muscle, items]) => (
              <View key={muscle} style={styles.group}>
                <AppText weight="bold" size={13} color={colors.muted}>
                  {muscle}
                </AppText>
                {items.map((e) => (
                  <Pressable
                    key={e.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/library/[exerciseId]', params: { exerciseId: e.id } })}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <AppText weight="bold" size={16}>
                      {e.name}
                    </AppText>
                    <AppText size={12} color={colors.muted}>
                      {e.kind === 'time' ? 'بالوقت · ' : ''}
                      {countAr(e.variantCount, TOOLS)}
                      {e.uses ? ` · اتلعب ${countAr(e.uses, TIMES)}` : ''}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ))}
            <Button label="+ تمرين جديد" variant="dashed" size="md" onPress={() => setPrompt('library')} />
          </>
        )}
      </ScrollView>

      <PromptModal
        visible={prompt === 'programs'}
        title="نظام جديد"
        fields={[{ key: 'name', label: 'اسم النظام', placeholder: 'مثلاً: Push / Pull / Legs' }]}
        submitLabel="اعمله"
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => {
          const id = createProgram(name);
          router.push({ pathname: '/programs/[programId]', params: { programId: id } });
        }}
      />
      <PromptModal
        visible={prompt === 'library'}
        title="تمرين جديد"
        fields={NEW_EXERCISE_FIELDS}
        submitLabel="ضيفه"
        onClose={() => setPrompt(null)}
        onSubmit={({ name, muscle, kind }) => {
          const id = createExercise(name, muscle, kind as ExerciseKind);
          router.push({ pathname: '/library/[exerciseId]', params: { exerciseId: id } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 3,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: {
    backgroundColor: colors.accent,
  },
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
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  group: {
    gap: 6,
    marginBottom: 6,
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  pressed: {
    borderColor: colors.accent,
  },
});
