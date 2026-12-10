import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import { INDIAN_STATES } from './billing';

/** Field that opens a full-screen list of Indian states and union territories. */
export function StatePicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (state: string) => void;
  error?: string;
}) {
  const { colors, radius, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: spacing.xxs }}>
      <Text variant="small" color="ink" style={{ fontFamily: typography.bodyMedium.fontFamily }}>
        State
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `State, ${value}. Change.` : 'Choose state'}
        onPress={() => setOpen(true)}
        style={[
          styles.field,
          {
            borderColor: error ? colors.error : colors.border,
            borderWidth: error ? 1.5 : 1,
            borderRadius: radius.button,
            backgroundColor: colors.surface,
            paddingHorizontal: spacing.md,
            gap: spacing.sm,
          },
        ]}
      >
        <Icon name="location-outline" size={20} color="muted" />
        <Text color={value ? 'ink' : 'muted'} style={styles.flex} numberOfLines={1}>
          {value || 'Choose your state'}
        </Text>
        <Icon name="chevron-down" size={18} color="muted" />
      </Pressable>
      {error ? (
        <Text variant="small" color="error">
          {error}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          <View style={[styles.header, { paddingHorizontal: spacing.screen, gap: spacing.sm }]}>
            <Text variant="section" style={styles.flex}>
              Choose your state
            </Text>
            <IconButton icon="close" accessibilityLabel="Close" size={40} onPress={() => setOpen(false)} />
          </View>
          <FlatList
            data={INDIAN_STATES}
            keyExtractor={(s) => s}
            contentContainerStyle={{
              paddingHorizontal: spacing.screen,
              paddingBottom: insets.bottom + spacing.lg,
            }}
            ItemSeparatorComponent={() => (
              <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
            )}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item === value }}
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  { paddingVertical: spacing.md, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={styles.flex}>{item}</Text>
                {item === value ? <Icon name="checkmark" size={20} color="primary" /> : null}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  option: { flexDirection: 'row', alignItems: 'center' },
});
