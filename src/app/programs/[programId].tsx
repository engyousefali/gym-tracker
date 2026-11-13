import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PromptModal } from '@/components/PromptModal';
import { ReorderRow } from '@/components/ReorderRow';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import { addDay, deleteDay, deleteProgram, getProgramDays, moveDay, renameProgram } from '@/db/library';
import { useDbQuery } from '@/db/useDbQuery';
import { getProgram } from '@/db/workout';
import { countAr, EXERCISES } from '@/lib/arabic';
import { colors } from '@/theme';

export default function ProgramEditorScreen() {
  const { programId: param } = useLocalSearchParams<{ programId: string }>();
  const programId = Number(param);
  const program = useDbQuery(() => getProgram(programId), [programId]);
  const days = useDbQuery(() => getProgramDays(programId), [programId]);
  const [prompt, setPrompt] = useState<'rename' | 'day' | null>(null);

  if (!program) {
    return (
      <Screen>
        <ScreenHeader title="النظام مش موجود" />
      </Screen>
    );
  }

  const confirmDeleteDay = (id: number, name: string) =>
    Alert.alert(`تمسح يوم "${name}"؟`, 'هيتشال من النظام. التمارين اللي اتسجّلت قبل كده في السجل مش هتتأثر.', [
      { text: 'لأ', style: 'cancel' },
      { text: 'امسح', style: 'destructive', onPress: () => deleteDay(id) },
    ]);

  const confirmDeleteProgram = () =>
    Alert.alert(`تمسح نظام "${program.name}"؟`, 'هيتمسح بكل أيامه. السجل مش هيتأثر.', [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'امسح',
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteProgram(programId);
        },
      },
    ]);

  return (
    <Screen>
      <ScreenHeader title={program.name} subtitle="اضغط على اليوم عشان تعدّل تمارينه" />
      <ScrollView contentContainerStyle={styles.content}>
        {days.length === 0 ? (
          <AppText size={14} color={colors.muted}>
            النظام لسه مفيهوش أيام.
          </AppText>
        ) : null}
        {days.map((d, i) => (
          <ReorderRow
            key={d.id}
            index={i}
            count={days.length}
            title={d.name}
            subtitle={countAr(d.exerciseCount, EXERCISES)}
            onPress={() => router.push({ pathname: '/template/[dayId]', params: { dayId: d.id } })}
            onMove={(delta) => moveDay(programId, d.id, delta)}
            onRemove={() => confirmDeleteDay(d.id, d.name)}
            removeLabel={`امسح يوم ${d.name}`}
          />
        ))}
        <Button label="+ يوم جديد" variant="dashed" size="md" onPress={() => setPrompt('day')} />
      </ScrollView>

      <BottomBar>
        <Button label="غيّر الاسم" variant="outline" style={styles.grow} onPress={() => setPrompt('rename')} />
        <Button label="امسح النظام" variant="outline" onPress={confirmDeleteProgram} />
      </BottomBar>

      <PromptModal
        visible={prompt === 'rename'}
        title="اسم النظام"
        fields={[{ key: 'name', label: 'الاسم', initial: program.name }]}
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => renameProgram(programId, name)}
      />
      <PromptModal
        visible={prompt === 'day'}
        title="يوم جديد"
        fields={[{ key: 'name', label: 'اسم اليوم', placeholder: 'مثلاً: رجل' }]}
        submitLabel="ضيفه"
        onClose={() => setPrompt(null)}
        onSubmit={({ name }) => {
          const dayId = addDay(programId, name);
          router.push({ pathname: '/template/[dayId]', params: { dayId } });
        }}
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
  grow: {
    flex: 1,
  },
});
