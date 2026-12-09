import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
  /** Show the brand `↗` arrow after the label. */
  arrow?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  size?: 'md' | 'sm';
};

/**
 * Brand button (guide §6.4): primary is solid navy (inverted on dark), 16 radius, Title Case label.
 * Never blue- or gold-filled.
 */
export function Button({
  title,
  variant = 'primary',
  loading = false,
  arrow = false,
  icon,
  fullWidth = false,
  size = 'md',
  disabled,
  ...rest
}: ButtonProps) {
  const { colors, radius, spacing } = useTheme();
  const isDisabled = disabled || loading;

  const palette = {
    primary: { bg: colors.buttonPrimaryBg, fg: colors.buttonPrimaryText, border: colors.buttonPrimaryBg },
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    destructive: { bg: colors.surface, fg: colors.error, border: colors.error },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      accessibilityLabel={title}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 6 : 0}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: radius.button,
          minHeight: size === 'sm' ? 40 : 52,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
          opacity: disabled && !loading ? 0.5 : pressed ? 0.8 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={[styles.row, { gap: spacing.xs }]}>
          {icon ? <Icon name={icon} size={18} rawColor={palette.fg} /> : null}
          <Text variant="button" style={{ color: palette.fg }}>
            {title}
          </Text>
          {arrow ? (
            <Text variant="button" style={{ color: palette.fg }}>
              ↗
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  /** Required: icon buttons have no visible text. */
  accessibilityLabel: string;
  variant?: 'plain' | 'outline' | 'filled';
  size?: number;
};

/** Fully round icon button (guide §6.4). Minimum 44pt touch target. */
export function IconButton({ icon, variant = 'outline', size = 44, disabled, ...rest }: IconButtonProps) {
  const { colors } = useTheme();
  const bg =
    variant === 'filled' ? colors.buttonPrimaryBg : variant === 'outline' ? colors.surface : 'transparent';
  const fg = variant === 'filled' ? colors.buttonPrimaryText : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={Math.max(0, (44 - size) / 2)}
      style={({ pressed }) => [
        styles.round,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderColor: variant === 'outline' ? colors.border : 'transparent',
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
      {...rest}
    >
      <Icon name={icon} size={Math.round(size * 0.45)} rawColor={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  round: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
