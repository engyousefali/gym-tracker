import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, fonts } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export type PromptField = {
  key: string;
  label: string;
  placeholder?: string;
  initial?: string;
  /** Makes the field a choice between these buttons instead of a text input. */
  options?: { value: string; label: string }[];
};

type Props = {
  visible: boolean;
  title: string;
  fields: PromptField[];
  submitLabel?: string;
  /** Throw an Error to show its message and keep the dialog open. */
  onSubmit: (values: Record<string, string>) => void;
  onClose: () => void;
};

/** Small text-input dialog (Alert.prompt is iOS-only). */
export function PromptModal({ visible, title, fields, submitLabel = 'حفظ', onSubmit, onClose }: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setValues(Object.fromEntries(fields.map((f) => [f.key, f.initial ?? ''])));
      setError(null);
    }
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const submit = () => {
    try {
      onSubmit(values);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="قفل" onPress={onClose} />
        <View style={styles.dialog}>
          <AppText weight="extrabold" size={18}>
            {title}
          </AppText>
          {fields.map((f, i) => (
            <View key={f.key} style={styles.field}>
              <AppText size={13} color={colors.muted}>
                {f.label}
              </AppText>
              {f.options ? (
                <View style={styles.choice} accessibilityRole="radiogroup" accessibilityLabel={f.label}>
                  {f.options.map((o) => {
                    const on = (values[f.key] ?? f.initial) === o.value;
                    return (
                      <Pressable
                        key={o.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        onPress={() => setValues((v) => ({ ...v, [f.key]: o.value }))}
                        style={[styles.choiceBtn, on && styles.choiceOn]}
                      >
                        <AppText weight="bold" size={14} color={on ? colors.onAccent : colors.textSecondary}>
                          {o.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  value={values[f.key] ?? ''}
                  onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
                  placeholder={f.placeholder}
                  placeholderTextColor={colors.muted}
                  autoFocus={i === 0}
                  returnKeyType={i === fields.length - 1 ? 'done' : 'next'}
                  onSubmitEditing={i === fields.length - 1 ? submit : undefined}
                  accessibilityLabel={f.label}
                  style={styles.input}
                />
              )}
            </View>
          ))}
          {error ? (
            <AppText size={13} color={colors.danger}>
              {error}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <Button label={submitLabel} size="md" style={styles.grow} onPress={submit} />
            <Button label="إلغاء" variant="outline" size="md" onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    direction: 'rtl', // a Modal is its own root, outside Screen
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  field: {
    gap: 4,
  },
  input: {
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
    color: colors.text,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  choice: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 3,
  },
  choiceBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceOn: {
    backgroundColor: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  grow: {
    flex: 1,
  },
});
