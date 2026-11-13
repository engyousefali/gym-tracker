import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { discardSession, getLastFinishedSession, getOpenSession } from '@/db/workout';
import { countAr, EXERCISES, SETS } from '@/lib/arabic';
import { formatDateAr, localDate, relativeDateAr } from '@/lib/date';
import { useWorkoutStore } from '@/store/workout';
import { colors } from '@/theme';

const NAV: { label: string; href: '/history' | '/progress' | '/programs' | null }[] = [
  { label: 'الرئيسية', href: null },
  { label: 'السجل', href: '/history' },
  { label: 'التقدّم', href: '/progress' },
  { label: 'الأنظمة', href: '/programs' },
];

export default function HomeScreen() {
  const open = useDbQuery(() => getOpenSession(), []);
  const last = useDbQuery(() => getLastFinishedSession(), []);

  const activeSessionId = useWorkoutStore((s) => s.sessionId);
  const clearWorkout = useWorkoutStore((s) => s.clear);

  // Back to where the user was: the exercise screen if the workout had started, else today's list.
  const resume = (sessionId: number) => {
    router.push({ pathname: '/workout/today', params: { sessionId } });
    if (activeSessionId === sessionId) router.push({ pathname: '/workout/log', params: { sessionId } });
  };

  const confirmDiscard = (sessionId: number) =>
    Alert.alert('تلغي التمرين ده؟', 'كل اللي اتسجّل فيه هيتمسح.', [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'الغيه',
        style: 'destructive',
        onPress: () => {
          discardSession(sessionId);
          if (activeSessionId === sessionId) clearWorkout();
        },
      },
    ]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.grow}>
            <AppText size={14} color={colors.muted}>
              {formatDateAr(localDate())}
            </AppText>
            <AppText weight="extrabold" size={32}>
              يلا نتمرن
            </AppText>
          </View>
          <Button label="الإعدادات" variant="outline" size="md" onPress={() => router.push('/settings')} />
        </View>

        {open ? (
          <View style={[styles.card, styles.openCard]}>
            <AppText size={13} color={colors.muted}>
              {open.source === 'live' ? 'عندك تمرين مفتوح' : 'عندك تسجيل تمرين قديم مفتوح'}
            </AppText>
            <AppText weight="bold" size={20}>
              {open.dayName ?? 'تمرين'} · {relativeDateAr(open.date)}
            </AppText>
            <View style={styles.row}>
              <Button
                label="كمّل التمرين"
                style={styles.grow}
                onPress={() => resume(open.id)}
              />
              <Button label="الغيه" variant="outline" onPress={() => confirmDiscard(open.id)} />
            </View>
          </View>
        ) : (
          <Button label="ابدأ تمرين النهاردة" size="xl" onPress={() => router.push('/workout/systems')} />
        )}

        {/* One open workout at a time: finish or cancel it before logging an old one. */}
        <Button
          label="إضافة تمرين قديم"
          variant="outline"
          size="md"
          disabled={!!open}
          onPress={() => router.push({ pathname: '/workout/systems', params: { mode: 'manual' } })}
        />

        <Pressable
          accessibilityRole={last ? 'button' : undefined}
          disabled={!last}
          onPress={() => last && router.push({ pathname: '/history/[id]', params: { id: last.id } })}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <AppText size={13} color={colors.muted}>
            آخر تمرين
          </AppText>
          {last ? (
            <>
              <AppText weight="bold" size={18}>
                {last.dayName ?? 'تمرين'} · {countAr(last.exerciseCount, EXERCISES)}
              </AppText>
              <AppText size={13} color={colors.muted}>
                {relativeDateAr(last.date)} · {countAr(last.setCount, SETS)}
              </AppText>
            </>
          ) : (
            <AppText weight="bold" size={17}>
              لسه ماسجّلتش أي تمرين
            </AppText>
          )}
        </Pressable>
      </ScrollView>

      <View style={styles.nav} accessibilityRole="tablist">
        {NAV.map((item) => {
          const active = item.href === null && item.label === 'الرئيسية';
          const enabled = active || item.href !== null;
          return (
            <Pressable
              key={item.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled: !enabled }}
              disabled={!enabled || active}
              onPress={() => item.href && router.push(item.href)}
              style={({ pressed }) => [styles.navItem, pressed && { opacity: 0.6 }]}
            >
              <AppText
                weight={active ? 'bold' : 'regular'}
                size={13}
                color={active ? colors.accent : colors.muted}
                style={!enabled && styles.navSoon}
              >
                {item.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 20,
    gap: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  openCard: {
    borderColor: colors.accent,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  grow: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    borderColor: colors.accent,
  },
  nav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bar,
  },
  navItem: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navSoon: {
    opacity: 0.45,
  },
});
