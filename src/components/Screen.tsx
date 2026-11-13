import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './Button';
import { Chevron } from './Icon';

/**
 * Root of every screen. `direction: 'rtl'` lays the screen out right-to-left in Expo Go too,
 * where I18nManager / the expo-localization forcesRTL option don't apply.
 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {children}
    </SafeAreaView>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack = () => router.back(),
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.header}>
      <IconButton onPress={onBack} label="رجوع" filled>
        <Chevron direction="right" />
      </IconButton>
      <View style={styles.headerText}>
        <AppText weight="extrabold" size={21}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText size={13} color={colors.muted}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/** Fixed bar at the bottom of a screen for its main action. */
export function BottomBar({ children }: { children: ReactNode }) {
  return <View style={styles.bottomBar}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    direction: 'rtl',
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    paddingBottom: 8,
    paddingHorizontal: 12,
  },
  headerText: {
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bar,
    flexDirection: 'row',
    gap: 10,
  },
});
