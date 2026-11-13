import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'outline' | 'dashed';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'lg' | 'xl';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const HEIGHT = { md: 52, lg: 56, xl: 64 } as const;
const FONT = { md: 16, lg: 18, xl: 20 } as const;

export function Button({ label, onPress, variant = 'primary', size = 'lg', disabled, style }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { minHeight: HEIGHT[size], borderRadius: size === 'xl' ? 18 : 16 },
        primary ? styles.primary : variant === 'dashed' ? styles.dashed : styles.outline,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 },
        style,
      ]}
    >
      <AppText
        weight={primary ? 'extrabold' : 'bold'}
        size={variant === 'dashed' ? 15 : FONT[size]}
        color={primary ? colors.onAccent : variant === 'dashed' ? colors.textSecondary : colors.text}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/** Square 44px button for icons (back, close, reorder). */
export function IconButton({
  onPress,
  label,
  children,
  filled = true,
  disabled,
  size = 44,
}: {
  onPress: () => void;
  label: string;
  children: ReactNode;
  filled?: boolean;
  disabled?: boolean;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.icon,
        { width: size, height: 44, backgroundColor: filled ? colors.surface2 : 'transparent' },
        (pressed || disabled) && { opacity: disabled ? 0.3 : 0.6 },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primary: {
    backgroundColor: colors.accent,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  dashed: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  icon: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
