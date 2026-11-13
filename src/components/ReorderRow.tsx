import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './Button';
import { Chevron, CloseIcon } from './Icon';

type Props = {
  index: number;
  count: number;
  title: string;
  subtitle?: string | null;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  removeLabel: string;
  /** Makes the title area tappable (e.g. open a day). */
  onPress?: () => void;
};

/** Numbered list row with up / down / remove buttons (today's list, day templates, program days). */
export function ReorderRow({ index, count, title, subtitle, onMove, onRemove, removeLabel, onPress }: Props) {
  const text = (
    <>
      <AppText weight="bold" size={17}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText size={12} color={colors.muted}>
          {subtitle}
        </AppText>
      ) : null}
    </>
  );
  return (
    <View style={styles.item}>
      <AppText weight="extrabold" size={15} color={colors.muted} style={styles.num}>
        {index + 1}
      </AppText>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.text, pressed && { opacity: 0.6 }]}>
          {text}
        </Pressable>
      ) : (
        <View style={styles.text}>{text}</View>
      )}
      <IconButton label="لفوق" filled={false} size={40} disabled={index === 0} onPress={() => onMove(-1)}>
        <Chevron direction="up" color={colors.textSecondary} />
      </IconButton>
      <IconButton label="لتحت" filled={false} size={40} disabled={index === count - 1} onPress={() => onMove(1)}>
        <Chevron direction="down" color={colors.textSecondary} />
      </IconButton>
      <IconButton label={removeLabel} onPress={onRemove}>
        <CloseIcon />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  num: {
    width: 32,
    textAlign: 'center',
  },
  text: {
    flex: 1,
    paddingVertical: 2,
    minHeight: 44,
    justifyContent: 'center',
  },
});
