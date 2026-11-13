import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Screen, ScreenHeader } from '@/components/Screen';
import { useDbQuery } from '@/db/useDbQuery';
import { getHistory } from '@/db/workout';
import { countAr, EXERCISES, SETS } from '@/lib/arabic';
import { durationAr, monthAr, relativeDateAr } from '@/lib/date';
import { colors } from '@/theme';

type Session = ReturnType<typeof getHistory>[number];
type Row = { kind: 'month'; key: string; label: string } | { kind: 'session'; key: string; session: Session };

const SOURCE_TAG: Record<Session['source'], string | null> = { live: null, manual: 'متسجّل بعدين', imported: 'من ملف' };

export default function HistoryScreen() {
  const sessions = useDbQuery(() => getHistory(), []);

  // Flat list of month headers and session cards (sessions are already newest first).
  const rows: Row[] = [];
  let month = '';
  for (const s of sessions) {
    const m = s.date.slice(0, 7);
    if (m !== month) {
      month = m;
      rows.push({ kind: 'month', key: `m-${m}`, label: monthAr(s.date) });
    }
    rows.push({ kind: 'session', key: `s-${s.id}`, session: s });
  }

  return (
    <Screen>
      <ScreenHeader title="السجل" subtitle={countAr(sessions.length, EXERCISES)} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <AppText size={15} color={colors.muted} style={styles.empty}>
            لسه مفيش تمارين متسجّلة
          </AppText>
        }
        renderItem={({ item }) =>
          item.kind === 'month' ? (
            <AppText weight="bold" size={14} color={colors.muted} style={styles.month}>
              {item.label}
            </AppText>
          ) : (
            <SessionCard session={item.session} />
          )
        }
      />
    </Screen>
  );
}

function SessionCard({ session: s }: { session: Session }) {
  const tag = SOURCE_TAG[s.source];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/history/[id]', params: { id: s.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardMain}>
        <AppText weight="bold" size={18}>
          {s.dayName ?? 'تمرين'}
        </AppText>
        <AppText size={13} color={colors.muted}>
          {relativeDateAr(s.date)} · {countAr(s.exerciseCount, EXERCISES)} · {countAr(s.setCount, SETS)}
        </AppText>
      </View>
      <View style={styles.cardSide}>
        {s.durationSeconds != null ? (
          <AppText size={13} color={colors.textSecondary}>
            {durationAr(s.durationSeconds)}
          </AppText>
        ) : null}
        {tag ? (
          <AppText size={11} color={colors.muted}>
            {tag}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 8,
  },
  empty: {
    textAlign: 'center',
    paddingTop: 48,
  },
  month: {
    marginTop: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    borderColor: colors.accent,
  },
  cardMain: {
    flex: 1,
  },
  cardSide: {
    alignItems: 'flex-end',
  },
});
