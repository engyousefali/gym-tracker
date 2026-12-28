import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { WorkoutSet } from '@/db/schema';
import { deleteSet, updateSet } from '@/db/workout';
import { formatDuration, parseDuration } from '@/lib/number';
import { useWorkoutStore } from '@/store/workout';
import { colors, fonts } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './Button';
import { CloseIcon } from './Icon';

type Props = {
  set: WorkoutSet;
  /** Last time's duration for the same set number, shown as a placeholder. */
  hint?: { durationSeconds: number | null };
};

const show = (seconds: number | null | undefined) => (seconds == null ? '' : formatDuration(seconds));

/**
 * One set of a timed exercise (cardio, plank): its duration, typed ("1:30") or measured with the
 * stopwatch. The stopwatch lives in the store as a start time, so it keeps running if the app closes.
 */
export function TimedSetRow({ set, hint }: Props) {
  const setTimer = useWorkoutStore((s) => s.setTimer);
  const startSetTimer = useWorkoutStore((s) => s.startSetTimer);
  const stopSetTimer = useWorkoutStore((s) => s.stopSetTimer);
  const running = setTimer?.setId === set.id;

  // Text being typed; otherwise the saved duration is shown.
  const [draft, setDraft] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  const stop = () => {
    const r = stopSetTimer();
    if (r) updateSet(r.setId, { durationSeconds: r.seconds });
  };

  const start = () => {
    stop(); // one stopwatch at a time: save the one that was running, if any
    setDraft(null);
    startSetTimer(set.id);
  };

  return (
    <View style={styles.row}>
      <AppText weight="extrabold" size={16} style={styles.num}>
        {set.setNumber}
      </AppText>

      {running ? (
        <View style={[styles.input, styles.live]} accessibilityLiveRegion="none">
          <AppText weight="extrabold" size={22} color={colors.accent} style={styles.liveText}>
            {formatDuration((now - setTimer!.startedAt) / 1000)}
          </AppText>
        </View>
      ) : (
        <TextInput
          value={draft ?? show(set.durationSeconds)}
          onFocus={() => setDraft(show(set.durationSeconds))}
          onBlur={() => setDraft(null)}
          onChangeText={(t) => {
            setDraft(t);
            updateSet(set.id, { durationSeconds: parseDuration(t) });
          }}
          keyboardType="numbers-and-punctuation"
          selectTextOnFocus
          placeholder={hint?.durationSeconds != null ? show(hint.durationSeconds) : '00:00'}
          placeholderTextColor={colors.muted}
          accessibilityLabel={`وقت المجموعة ${set.setNumber}`}
          style={styles.input}
        />
      )}

      <Pressable
        accessibilityRole="button"
        onPress={running ? stop : start}
        style={({ pressed }) => [styles.btn, running ? styles.btnStop : styles.btnStart, pressed && { opacity: 0.7 }]}
      >
        <AppText weight="extrabold" size={15} color={running ? colors.text : colors.onAccent}>
          {running ? 'وقف' : set.durationSeconds ? 'تاني' : 'ابدأ'}
        </AppText>
      </Pressable>

      <IconButton
        label={`امسح المجموعة ${set.setNumber}`}
        onPress={() => {
          if (running) stopSetTimer();
          deleteSet(set.id);
        }}
      >
        <CloseIcon size={14} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  num: {
    width: 28,
    textAlign: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
    color: colors.text,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 20,
    paddingVertical: 0,
  },
  live: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.accent,
  },
  liveText: {
    fontVariant: ['tabular-nums'],
  },
  btn: {
    minWidth: 72,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  btnStart: {
    backgroundColor: colors.accent,
  },
  btnStop: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
});
