import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Header, Heading, Icon, IconButton, Logo, Screen, SebiLine, Text } from '@/components/ui';
import { useTheme } from '@/theme';

type Props = {
  /** Header title (short). */
  title: string;
  /** Large heading; `phrase` is the gold italic word. */
  heading: string;
  phrase?: string;
  subtitle?: string;
  /** First screen of the modal shows a close button instead of back. */
  onClose?: () => void;
  onBack?: () => void;
  showLogo?: boolean;
  children: ReactNode;
};

/** Shared layout for the auth screens: header, brand heading, form body, SEBI line. */
export function AuthScaffold({
  title,
  heading,
  phrase,
  subtitle,
  onClose,
  onBack,
  showLogo = false,
  children,
}: Props) {
  const { spacing } = useTheme();
  return (
    <Screen
      edges={['bottom']}
      header={
        <Header
          title={title}
          back={!onClose}
          onBack={onBack}
          right={
            onClose ? (
              <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} size={40} />
            ) : undefined
          }
        />
      }
      contentStyle={{ paddingBottom: spacing.xxl, gap: spacing.lg }}
    >
      <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
        {showLogo ? (
          <View style={{ marginBottom: spacing.sm }}>
            <Logo size={56} />
          </View>
        ) : null}
        <Heading variant="title" phrase={phrase}>
          {heading}
        </Heading>
        {subtitle ? <Text color="muted">{subtitle}</Text> : null}
      </View>
      {children}
      <View style={{ marginTop: spacing.md }}>
        <SebiLine />
      </View>
    </Screen>
  );
}

type NoticeProps = {
  tone?: 'error' | 'info' | 'success';
  message: string;
  children?: ReactNode;
};

/** Form-level message (server errors that don't belong to one field), announced to screen readers. */
export function FormNotice({ tone = 'error', message, children }: NoticeProps) {
  const { colors, radius, spacing } = useTheme();
  const palette = {
    error: { border: colors.error, icon: 'alert-circle-outline' as const, color: 'error' as const },
    info: { border: colors.primary, icon: 'information-circle-outline' as const, color: 'primary' as const },
    success: {
      border: colors.success,
      icon: 'checkmark-circle-outline' as const,
      color: 'successText' as const,
    },
  }[tone];
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          borderColor: palette.border,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          padding: spacing.sm,
          gap: spacing.xs,
        },
      ]}
    >
      <View style={[styles.row, { gap: spacing.xs }]}>
        <Icon name={palette.icon} size={20} color={palette.color} />
        <Text variant="small" style={styles.flex}>
          {message}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** Inline text link (e.g. "Create an account") with a 48dp-friendly hit area. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Text
      variant="small"
      color="primary"
      accessibilityRole="link"
      onPress={onPress}
      suppressHighlighting
      style={styles.link}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  link: { paddingVertical: 6, textDecorationLine: 'underline' },
});
