import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { WorkoutSet } from '@/db/schema';
import { deleteSet, updateSet } from '@/db/workout';
import { formatNumber, parseNumber } from '@/lib/number';
import { colors, fonts } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './Button';
import { CloseIcon } from './Icon';

type Props = {
  set: WorkoutSet;
  unitLabel: string;
  /** Last time's numbers for the same set number, shown as placeholders. */
  hint?: { weight: number | null; reps: number | null };
};

/**
 * One set: big weight and reps inputs. The text lives in local state (so "22." can be typed)
 * and every change is written straight to SQLite, so nothing is lost if the app is closed.
 */
export function SetRow({ set, unitLabel, hint }: Props) {
  const [weight, setWeight] = useState(formatNumber(set.weight));
  const [reps, setReps] = useState(formatNumber(set.reps));

  return (
    <View style={styles.row}>
      <AppText weight="extrabold" size={16} style={styles.num}>
        {set.setNumber}
      </AppText>
      <TextInput
        value={weight}
        onChangeText={(t) => {
          setWeight(t);
          updateSet(set.id, { weight: parseNumber(t) });
        }}
        keyboardType="decimal-pad"
        selectTextOnFocus
        placeholder={hint?.weight != null ? formatNumber(hint.weight) : unitLabel}
        placeholderTextColor={colors.muted}
        accessibilityLabel={`وزن المجموعة ${set.setNumber}`}
        style={styles.input}
      />
      <TextInput
        value={reps}
        onChangeText={(t) => {
          setReps(t);
          const n = parseNumber(t);
          updateSet(set.id, { reps: n == null ? null : Math.round(n) });
        }}
        keyboardType="number-pad"
        selectTextOnFocus
        placeholder={hint?.reps != null ? formatNumber(hint.reps) : '0'}
        placeholderTextColor={colors.muted}
        accessibilityLabel={`عدات المجموعة ${set.setNumber}`}
        style={styles.input}
      />
      <IconButton label={`امسح المجموعة ${set.setNumber}`} onPress={() => deleteSet(set.id)}>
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
});
