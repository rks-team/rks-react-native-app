import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/** Tappable settings row: icon · label (+ detail) · trailing content or chevron. */
export function MenuRow({
  icon,
  label,
  detail,
  onPress,
  trailing,
  destructive,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  destructive?: boolean;
}) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          gap: spacing.sm,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.md,
          backgroundColor: pressed ? colors.accentTint : 'transparent',
        },
      ]}
    >
      <Icon name={icon} size={20} color={destructive ? 'error' : 'primary'} />
      <View style={styles.flex}>
        <Text color={destructive ? 'error' : 'ink'}>{label}</Text>
        {detail ? (
          <Text variant="small" color="muted" numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Icon name="chevron-forward" size={18} color="muted" /> : null)}
    </Pressable>
  );
}

/** A card-like group of MenuRows with hairline separators. */
export function MenuGroup({ children }: { children: ReactNode[] | ReactNode }) {
  const { colors, radius } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View
      style={{
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        overflow: 'hidden',
      }}
    >
      {items.map((child, i) => (
        <View key={i}>
          {i > 0 ? (
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
          ) : null}
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
});
