import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDuration } from '@/lib/number';
import { restElapsedMs, useWorkoutStore } from '@/store/workout';
import { colors } from '@/theme';

import { AppText } from './AppText';

/** Count-up rest timer. Display only: the time is derived from the stored timestamps on every tick. */
export function RestTimer() {
  const restStartedAt = useWorkoutStore((s) => s.restStartedAt);
  const pausedElapsedMs = useWorkoutStore((s) => s.pausedElapsedMs);
  const pauseRest = useWorkoutStore((s) => s.pauseRest);
  const resumeRest = useWorkoutStore((s) => s.resumeRest);
  const resetRest = useWorkoutStore((s) => s.resetRest);

  const running = restStartedAt != null;
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  const elapsedMs = restElapsedMs({ restStartedAt, pausedElapsedMs }, running ? now : undefined);
  const idle = !running && pausedElapsedMs === 0;

  const state = running ? 'وقت الراحة' : idle ? 'الراحة بتبدأ لما تدوس + مجموعة' : 'الراحة واقفة';
  const toggleLabel = running ? 'إيقاف' : idle ? 'ابدأ' : 'كمّل';

  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <AppText size={12} color={colors.muted}>
          {state}
        </AppText>
        <AppText weight="extrabold" size={32} style={styles.time} accessibilityLiveRegion="none">
          {formatDuration(elapsedMs / 1000)}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => (running ? pauseRest() : resumeRest())}
        style={({ pressed }) => [styles.btn, running ? styles.btnPaused : styles.btnAccent, pressed && styles.pressed]}
      >
        <AppText weight="extrabold" size={14} color={running ? colors.text : colors.onAccent}>
          {toggleLabel}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="صفّر التايمر"
        onPress={() => resetRest()}
        style={({ pressed }) => [styles.btn, styles.btnOutline, pressed && styles.pressed]}
      >
        <AppText weight="bold" size={14}>
          Reset
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  text: {
    flex: 1,
  },
  time: {
    lineHeight: 40,
    fontVariant: ['tabular-nums'],
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnAccent: {
    backgroundColor: colors.accent,
  },
  btnPaused: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  pressed: {
    opacity: 0.7,
  },
});
