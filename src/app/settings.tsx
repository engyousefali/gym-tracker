import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, AppState, Linking, PermissionsAndroid, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen, ScreenHeader } from '@/components/Screen';
import { backupSummary, restoreBackup, validateBackup } from '@/db/backup';
import { importWorkouts } from '@/db/importCsv';
import { pickTextFile, shareBackup } from '@/features/backup/files';
import { parseWorkoutCsv } from '@/features/import/csv';
import { countAr, EXERCISES, SETS } from '@/lib/arabic';
import { useWorkoutStore } from '@/store/workout';
import { colors } from '@/theme';

const CSV_SAMPLE = `date,day,exercise,equipment,set,weight,unit,reps
2025-03-01,أماميات,صدر مستوي,بار,1,50,kg,10
2025-03-03,خلفيات,تجديف,كابل,1,7,plates,12`;

const CSV_TYPES = ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/csv', 'application/vnd.ms-excel'];

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function SettingsScreen() {
  const [busy, setBusy] = useState(false);
  const clearWorkout = useWorkoutStore((s) => s.clear);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      Alert.alert('حصلت مشكلة', message(e));
    } finally {
      setBusy(false);
    }
  };

  const importCsv = () =>
    run(async () => {
      const text = await pickTextFile(CSV_TYPES);
      if (text == null) return;
      const { rows, errors } = parseWorkoutCsv(text);
      const errorText = errors
        .slice(0, 5)
        .map((e) => `سطر ${e.line}: ${e.message}`)
        .join('\n');
      if (rows.length === 0) {
        Alert.alert('مفيش حاجة تتضاف', errorText || 'الملف مفيهوش مجموعات.');
        return;
      }
      const sessionCount = new Set(rows.map((r) => `${r.date}|${r.day}`)).size;
      const setRows = rows.filter((r) => r.weight != null || r.reps != null).length;
      const summary = `${countAr(sessionCount, EXERCISES)} · ${countAr(setRows, SETS)}`;
      const skippedLines = errors.length ? `\n\n${errors.length} سطر فيهم مشاكل وهيتسابوا:\n${errorText}` : '';
      Alert.alert('تستورد الملف ده؟', summary + skippedLines, [
        { text: 'لأ', style: 'cancel' },
        {
          text: 'استورد',
          onPress: () => {
            try {
              const r = importWorkouts(rows);
              const lines = [
                `اتضاف ${countAr(r.sessions, EXERCISES)} و${countAr(r.sets, SETS)}.`,
                r.skipped.length ? `${r.skipped.length} اتسابوا لأنهم موجودين في السجل قبل كده.` : '',
                r.newExercises.length ? `تمارين جديدة في المكتبة: ${r.newExercises.join('، ')}` : '',
                r.newVariants.length ? `أدوات جديدة: ${r.newVariants.length}` : '',
              ];
              Alert.alert('تم الاستيراد', lines.filter(Boolean).join('\n'));
            } catch (e) {
              Alert.alert('الاستيراد ما اكتملش', `ماتغيّرش حاجة.\n${message(e)}`);
            }
          },
        },
      ]);
    });

  const exportBackup = () => run(shareBackup);

  const importBackup = () =>
    run(async () => {
      const text = await pickTextFile(['application/json', 'text/plain']);
      if (text == null) return;
      let backup;
      try {
        backup = validateBackup(JSON.parse(text));
      } catch (e) {
        throw new Error(e instanceof SyntaxError ? 'الملف ده مش JSON سليم' : message(e));
      }
      const s = backupSummary(backup);
      Alert.alert(
        'ترجّع النسخة دي؟',
        `كل الداتا اللي على الموبايل دلوقتي هتتمسح، ومكانها:\n${countAr(s.sessions, EXERCISES)} في السجل · ${countAr(s.sets, SETS)}`,
        [
          { text: 'لأ', style: 'cancel' },
          {
            text: 'رجّعها',
            style: 'destructive',
            onPress: () => {
              try {
                restoreBackup(backup);
                clearWorkout();
                Alert.alert('تم', 'النسخة رجعت.');
              } catch (e) {
                Alert.alert('الاسترجاع ما اكتملش', `الداتا القديمة زي ما هي.\n${message(e)}`);
              }
            },
          },
        ],
      );
    });

  return (
    <Screen>
      <ScreenHeader title="الإعدادات" />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="استيراد تمارين قديمة (CSV)">
          <AppText size={13} color={colors.textSecondary}>
            لو عندك تسجيلات في Excel أو Notes، حطها في ملف CSV بالأعمدة دي (سطر لكل مجموعة). التمارين والأدوات اللي مش
            موجودة هتتضاف للمكتبة لوحدها.
          </AppText>
          <View style={styles.code}>
            <AppText size={12} color={colors.textSecondary}>
              {CSV_SAMPLE}
            </AppText>
          </View>
          <Button label="اختار ملف CSV" size="md" disabled={busy} onPress={importCsv} />
        </Section>

        <Section title="نسخة احتياطية">
          <AppText size={13} color={colors.textSecondary}>
            كل الداتا على الموبايل بس. صدّر نسخة واحفظها على Drive، ورجّعها لو غيّرت الموبايل.
          </AppText>
          <Button label="صدّر نسخة" size="md" disabled={busy} onPress={exportBackup} />
          <Button label="رجّع نسخة" variant="outline" size="md" disabled={busy} onPress={importBackup} />
        </Section>

        {Platform.OS === 'android' ? <NotificationsSection /> : null}
      </ScrollView>
    </Screen>
  );
}

function NotificationsSection() {
  const [granted, setGranted] = useState<boolean | null>(null);
  const needsPermission = Number(Platform.Version) >= 33;

  const refresh = useCallback(() => {
    if (!needsPermission) return setGranted(true);
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).then(setGranted);
  }, [needsPermission]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const ask = async () => {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    // After "don't ask again" Android won't show the dialog; send the user to the app's settings.
    if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
    refresh();
  };

  return (
    <Section title="الإشعارات">
      <AppText size={13} color={colors.textSecondary}>
        إشعار تايمر الراحة بيظهر وانت برّه التطبيق، وفيه إيقاف / كمّل و Reset.
      </AppText>
      <AppText weight="bold" size={14} color={granted ? colors.accent : colors.muted}>
        {granted == null ? '...' : granted ? 'مسموح' : 'مش مسموح'}
      </AppText>
      {granted === false ? <Button label="اسمح بالإشعارات" size="md" onPress={ask} /> : null}
      <Button label="إعدادات الإشعارات" variant="outline" size="md" onPress={() => Linking.openSettings()} />
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText weight="extrabold" size={17}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 16,
  },
  section: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  code: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    direction: 'ltr',
  },
});
