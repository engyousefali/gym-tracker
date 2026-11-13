import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildBackup } from '@/db/backup';
import { localDate } from '@/lib/date';

/** Writes a JSON backup to the cache and opens the share sheet (Drive, WhatsApp, Files…). */
export async function shareBackup() {
  const file = new File(Paths.cache, `gym-backup-${localDate()}.json`);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(buildBackup()));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'احفظ النسخة الاحتياطية' });
}

/** Lets the user pick a file and returns its text, or null if they cancelled. */
export async function pickTextFile(types: string[]): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  if (result.canceled || !result.assets[0]) return null;
  return new File(result.assets[0].uri).text();
}
