import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { UNIT_LABEL } from '@/components/ExerciseCard';
import { RestTimer } from '@/components/RestTimer';
import { BottomBar, Screen, ScreenHeader } from '@/components/Screen';
import { SetRow } from '@/components/SetRow';
import { TimedSetRow } from '@/components/TimedSetRow';
import { useDbQuery } from '@/db/useDbQuery';
import {
  addSet,
  addVariant,
  countSets,
  ensureVariant,
  finishSession,
  getLastPerformance,
  getSession,
  getSessionExercise,
  getSessionExercises,
  getSets,
  getVariants,
  selectVariant,
  setUnit,
} from '@/db/workout';
import { relativeDateAr } from '@/lib/date';
import { formatDuration, formatNumber } from '@/lib/number';
import { useWorkoutStore } from '@/store/workout';
import { colors, fonts } from '@/theme';


export default function LogScreen() {
  const { sessionId: param } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(param);

  const storedSessionId = useWorkoutStore((s) => s.sessionId);
  const storedIndex = useWorkoutStore((s) => s.exerciseIndex);
  const setPosition = useWorkoutStore((s) => s.setPosition);
  const clearWorkout = useWorkoutStore((s) => s.clear);
  const lapRest = useWorkoutStore((s) => s.lapRest);

  const session = useDbQuery(() => getSession(sessionId), [sessionId]);
  // A finished session opened from history: edit sets only. No timer, and the store (which belongs
  // to the workout in progress, if any) is left alone.
  const editing = session?.endedAt != null;
  const timed = session?.source === 'live' && !editing;
  const [editIndex, setEditIndex] = useState(0);

  const list = useDbQuery(() => getSessionExercises(sessionId), [sessionId]);
  const wanted = editing ? editIndex : storedSessionId === sessionId ? storedIndex : 0;
  const index = Math.min(wanted, Math.max(0, list.length - 1));
  const current = list[index];
  const currentId = current?.id;

  useEffect(() => {
    if (session && !editing && storedSessionId !== sessionId) setPosition(sessionId, 0);
  }, [session, editing, sessionId, storedSessionId, setPosition]);

  // First visit to an exercise: pre-select the equipment used last time.
  useEffect(() => {
    if (currentId != null) ensureVariant(currentId);
  }, [currentId]);

  const se = useDbQuery(() => (currentId != null ? getSessionExercise(currentId) : undefined), [currentId]);
  const exerciseId = se?.exerciseId;
  const variantId = se?.variantId;
  const options = useDbQuery(() => (exerciseId != null ? getVariants(exerciseId) : []), [exerciseId]);
  const setList = useDbQuery(() => (currentId != null ? getSets(currentId) : []), [currentId]);
  const last = useDbQuery(
    () => (exerciseId != null ? getLastPerformance(variantId ?? null, sessionId, exerciseId) : null),
    [variantId, exerciseId, sessionId],
  );

  const [addingVariant, setAddingVariant] = useState(false);
  const [newVariant, setNewVariant] = useState('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    setAddingVariant(false);
    setNewVariant('');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentId]);

  if (!current || !se) {
    return (
      <Screen>
        <ScreenHeader title="مفيش تمارين" subtitle="ارجع ضيف تمرين للنهاردة" />
      </Screen>
    );
  }

  const unit = se.unit;
  const selected = options.find((v) => v.id === se.variantId);
  const isLast = index === list.length - 1;

  const goTo = (i: number) => (editing ? setEditIndex(i) : setPosition(sessionId, i));
  const prev = () => (index > 0 ? goTo(index - 1) : router.back());

  const finish = () => {
    // Edits are saved as they happen; go back past today's list to the session detail.
    if (editing) {
      router.dismiss(2);
      return;
    }
    const total = countSets(sessionId);
    Alert.alert('خلصت التمرين؟', total === 0 ? 'لسه ماسجّلتش ولا مجموعة.' : undefined, [
      { text: 'لسه', style: 'cancel' },
      {
        text: 'خلصت',
        onPress: () => {
          finishSession(sessionId);
          clearWorkout();
          router.dismissAll();
          router.push({ pathname: '/workout/summary', params: { sessionId } });
        },
      },
    ]);
  };

  const confirmVariant = () => {
    const name = newVariant.trim();
    if (name) selectVariant(se.id, addVariant(se.exerciseId, name));
    setAddingVariant(false);
    setNewVariant('');
  };

  // Measured by time (cardio, plank): duration instead of weight × reps, no unit.
  const byTime = se.kind === 'time';

  const lastText = (() => {
    if (!selected && options.length > 0) return '';
    if (!last) return selected ? `لسه ماعملتهوش بال${selected.equipment}` : 'لسه ماعملتهوش';
    if (byTime) {
      const parts = last.sets.map((s) => (s.durationSeconds != null ? formatDuration(s.durationSeconds) : '–'));
      return `آخر مرة (${relativeDateAr(last.date)}): ${parts.join(' · ')}`;
    }
    const parts = last.sets.map((s) =>
      s.weight != null ? `${formatNumber(s.weight)} × ${s.reps ?? '–'}` : `${s.reps ?? '–'}`,
    );
    return `آخر مرة (${relativeDateAr(last.date)}): ${parts.join(' · ')} ${UNIT_LABEL[last.unit]}`;
  })();

  return (
    <Screen>
      <ScreenHeader title={se.name} subtitle={`تمرين ${index + 1} من ${list.length}`} onBack={prev} />

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* No rest timer for back-dated sessions. */}
          {timed ? <RestTimer /> : null}

          {/* Equipment */}
          <View style={styles.section}>
            <AppText size={13} color={colors.muted}>
              هتلعبه بإيه؟
            </AppText>
            <View style={styles.chips}>
              {options.map((v) => {
                const on = v.id === se.variantId;
                return (
                  <Pressable
                    key={v.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => selectVariant(se.id, v.id)}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <AppText weight={on ? 'extrabold' : 'semibold'} size={14} color={on ? colors.onAccent : colors.textSecondary}>
                      {v.equipment}
                    </AppText>
                  </Pressable>
                );
              })}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="إضافة أداة"
                onPress={() => setAddingVariant(true)}
                style={[styles.chip, styles.chipAdd]}
              >
                <AppText size={18} color={colors.muted}>
                  +
                </AppText>
              </Pressable>
            </View>

            {addingVariant ? (
              <View style={styles.addRow}>
                <TextInput
                  value={newVariant}
                  onChangeText={setNewVariant}
                  onSubmitEditing={confirmVariant}
                  autoFocus
                  placeholder="مثلاً: سميث"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="اسم الأداة الجديدة"
                  style={styles.textInput}
                />
                <Button label="ضيف" size="md" onPress={confirmVariant} />
                <Button
                  label="إلغاء"
                  variant="outline"
                  size="md"
                  onPress={() => {
                    setAddingVariant(false);
                    setNewVariant('');
                  }}
                />
              </View>
            ) : null}

            {lastText ? (
              <AppText size={13} color={colors.muted}>
                {lastText}
              </AppText>
            ) : null}
          </View>

          {/* Unit */}
          <View style={styles.setsHeader}>
            <AppText weight="extrabold" size={16}>
              المجموعات
            </AppText>
            {byTime ? null : (
              <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel="وحدة الوزن">
                {(['kg', 'plates'] as const).map((u) => {
                  const on = unit === u;
                  return (
                    <Pressable
                      key={u}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setUnit(se.id, u)}
                      style={[styles.segBtn, on && styles.segOn]}
                    >
                      <AppText weight={on ? 'extrabold' : 'bold'} size={14} color={on ? colors.onAccent : colors.textSecondary}>
                        {UNIT_LABEL[u]}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Sets */}
          <View style={styles.section}>
            <View style={styles.colHeads}>
              <AppText size={12} color={colors.muted} style={styles.colNum}>
                #
              </AppText>
              {byTime ? (
                <>
                  <AppText size={12} color={colors.muted} style={styles.colInput}>
                    الوقت
                  </AppText>
                  <View style={styles.colTimed} />
                </>
              ) : (
                <>
                  <AppText size={12} color={colors.muted} style={styles.colInput}>
                    الوزن ({UNIT_LABEL[unit]})
                  </AppText>
                  <AppText size={12} color={colors.muted} style={styles.colInput}>
                    العدات
                  </AppText>
                  <View style={styles.colAction} />
                </>
              )}
            </View>

            {setList.map((s, i) => (
              <View key={s.id} style={styles.setBlock}>
                {s.restSeconds != null ? (
                  <View style={styles.rest}>
                    <View style={styles.restLine} />
                    <AppText size={12} color={colors.muted}>
                      راحة {formatDuration(s.restSeconds)}
                    </AppText>
                    <View style={styles.restLine} />
                  </View>
                ) : null}
                {byTime ? (
                  <TimedSetRow set={s} hint={last?.sets[i]} />
                ) : (
                  <SetRow set={s} unitLabel={UNIT_LABEL[unit]} hint={last?.sets[i]} />
                )}
              </View>
            ))}

            {setList.length === 0 ? (
              <AppText size={14} color={colors.muted} style={styles.empty}>
                مفيش مجموعات لسه
              </AppText>
            ) : null}

            <Button
              label="+ مجموعة"
              variant="dashed"
              size="md"
              // Live workouts: the rest since the last "+" goes on the new set and the timer restarts from 0.
              onPress={() => addSet(se.id, timed ? lapRest() : null)}
            />
          </View>
        </ScrollView>

        <BottomBar>
          <Button label={index > 0 ? 'اللي فات' : 'التمارين'} variant="outline" onPress={prev} />
          <Button
            label={isLast ? (editing ? 'تمام' : 'خلصت التمرين') : 'التمرين الجاي'}
            style={styles.flex}
            onPress={isLast ? finish : () => goTo(index + 1)}
          />
        </BottomBar>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 18,
  },
  section: {
    gap: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipAdd: {
    borderStyle: 'dashed',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
    color: colors.text,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  setsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 3,
  },
  segBtn: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segOn: {
    backgroundColor: colors.accent,
  },
  colHeads: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
  },
  colNum: {
    width: 28,
    textAlign: 'center',
  },
  colInput: {
    flex: 1,
    textAlign: 'center',
  },
  colAction: {
    width: 44,
  },
  colTimed: {
    width: 132, // stopwatch button + delete
  },
  setBlock: {
    gap: 8,
  },
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  restLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 12,
  },
});
