import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { type ColorTokens, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type CardProps = ViewProps & {
  /** Notice / selected backgrounds instead of the plain surface. */
  tone?: 'default' | 'info' | 'notice';
  padded?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** Flat card: surface, 1px border, radius 18, no shadow (guide §6.4). */
export function Card({ tone = 'default', padded = true, onPress, style, children, ...rest }: CardProps) {
  const { colors, radius, spacing } = useTheme();
  const bg = { default: colors.surface, info: colors.accentTint, notice: colors.goldSoft }[tone];
  const border = tone === 'default' ? colors.border : 'transparent';
  const cardStyle = [
    styles.card,
    { backgroundColor: bg, borderColor: border, borderRadius: radius.card, padding: padded ? spacing.md : 0 },
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={cardStyle} {...rest}>
      {children}
    </View>
  );
}

type PillProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
};

/** Round filter / tab pill. Selected = accent tint + primary text. */
export function Pill({ label, selected = false, onPress, icon }: PillProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          gap: spacing.xxs,
          backgroundColor: selected ? colors.accentTint : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? 'primary' : 'muted'} /> : null}
      <Text variant="small" color={selected ? 'primary' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}

export type BadgeTone = 'neutral' | 'info' | 'success' | 'error' | 'notice';

/** Status tag: mono uppercase label on a soft background (e.g. ACTIVE, EXPIRED, TARGET HIT). */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { colors, radius, spacing } = useTheme();
  const map: Record<BadgeTone, { bg: string; fg: keyof ColorTokens }> = {
    neutral: { bg: colors.background, fg: 'muted' },
    info: { bg: colors.accentTint, fg: 'primary' },
    success: { bg: colors.background, fg: 'successText' },
    error: { bg: colors.background, fg: 'error' },
    notice: { bg: colors.goldSoft, fg: 'ink' },
  };
  const { bg, fg } = map[tone];
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderColor: tone === 'success' || tone === 'error' ? colors[fg] : colors.border,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.xs,
        },
      ]}
    >
      <Text variant="label" color={fg}>
        {label}
      </Text>
    </View>
  );
}

export function Divider({ spacing: gap = 0 }: { spacing?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: gap }} />
  );
}

/** Key/value row for detail cards (entry, target, stop-loss, plan facts). */
export function InfoRow({
  label,
  value,
  valueColor = 'ink',
}: {
  label: string;
  value: ReactNode;
  valueColor?: keyof ColorTokens;
}) {
  return (
    <View style={styles.infoRow}>
      <Text variant="small" color="muted">
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text variant="number" color={valueColor} style={styles.infoValue}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, minHeight: 36 },
  badge: { borderWidth: 1, alignSelf: 'flex-start', paddingVertical: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    minHeight: 32,
  },
  infoValue: { flexShrink: 1, textAlign: 'right' },
});
