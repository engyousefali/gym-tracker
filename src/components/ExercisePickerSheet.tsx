import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { AppText } from './AppText';
import { Button, IconButton } from './Button';
import { CloseIcon } from './Icon';

type Props = {
  visible: boolean;
  title: string;
  options: { id: number; name: string; muscle: string | null }[];
  onPick: (exerciseId: number) => void;
  onClose: () => void;
  /** Shows a "+ تمرين جديد" button (library entry) at the bottom. */
  onCreateNew?: () => void;
};

/** Bottom sheet listing library exercises to add to a list. */
export function ExercisePickerSheet({ visible, title, options, onPick, onClose, onCreateNew }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="قفل" onPress={onClose} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.header}>
            <AppText weight="extrabold" size={18}>
              {title}
            </AppText>
            <IconButton label="قفل" onPress={onClose}>
              <CloseIcon />
            </IconButton>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {options.length === 0 ? (
              <AppText size={14} color={colors.muted}>
                كل تمارين المكتبة موجودة في القايمة.
              </AppText>
            ) : (
              options.map((e) => (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  onPress={() => onPick(e.id)}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                >
                  <View style={styles.itemText}>
                    <AppText weight="bold" size={16}>
                      {e.name}
                    </AppText>
                    {e.muscle ? (
                      <AppText size={12} color={colors.muted}>
                        {e.muscle}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText size={22} color={colors.accent}>
                    +
                  </AppText>
                </Pressable>
              ))
            )}
            {onCreateNew ? <Button label="+ تمرين جديد في المكتبة" variant="dashed" size="md" onPress={onCreateNew} /> : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
    direction: 'rtl', // a Modal is its own root, outside Screen
  },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  itemText: {
    flex: 1,
  },
  pressed: {
    borderColor: colors.accent,
  },
});
