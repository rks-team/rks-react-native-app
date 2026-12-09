import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Card } from './Surfaces';
import { Heading, Text } from './Text';

/** Calm pulsing placeholder block. */
export function Skeleton({
  width = '100%',
  height = 16,
  radius: r,
  style,
}: {
  width?: ViewStyle['width'];
  height?: number;
  radius?: number;
  style?: ViewStyle;
}) {
  const { colors, radius } = useTheme();
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width, height, borderRadius: r ?? radius.sm, backgroundColor: colors.border },
        animated,
        style,
      ]}
    />
  );
}

/** Skeleton shaped like a list card (calls, plans, memberships). */
export function SkeletonCard() {
  const { spacing } = useTheme();
  return (
    <Card accessibilityLabel="Loading" style={{ gap: spacing.sm }}>
      <Skeleton width="40%" height={12} />
      <Skeleton width="80%" height={20} />
      <Skeleton width="60%" height={14} />
    </Card>
  );
}

type StateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Nothing to show yet (no calls today, no memberships). */
export function EmptyState({
  icon = 'file-tray-outline',
  title,
  message,
  actionLabel,
  onAction,
}: StateProps) {
  return (
    <StateBlock
      icon={icon}
      iconColor="muted"
      title={title}
      message={message}
      actionLabel={actionLabel}
      onAction={onAction}
    />
  );
}

/** Something failed; offer a retry. */
export function ErrorState({
  title = 'Could not load this',
  message = 'Check your connection and try again.',
  actionLabel = 'Try Again',
  onAction,
}: Partial<StateProps>) {
  return (
    <StateBlock
      icon="cloud-offline-outline"
      iconColor="error"
      title={title}
      message={message}
      actionLabel={onAction ? actionLabel : undefined}
      onAction={onAction}
    />
  );
}

function StateBlock({
  icon,
  iconColor,
  title,
  message,
  actionLabel,
  onAction,
}: StateProps & { iconColor: 'muted' | 'error' }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={[
        styles.state,
        { gap: spacing.sm, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
      ]}
    >
      <View style={[styles.stateIcon, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name={icon ?? 'help-circle-outline'} size={28} color={iconColor} />
      </View>
      <Heading variant="section" align="center">
        {title}
      </Heading>
      {message ? (
        <Text color="muted" align="center">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.xs }}>
          <Button title={actionLabel} variant="secondary" size="sm" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/** True when the device has no usable connection. */
export function useIsOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(
    () =>
      NetInfo.addEventListener((s) => setOffline(s.isConnected === false || s.isInternetReachable === false)),
    [],
  );
  return offline;
}

/** Thin banner shown while offline. `forceVisible` is for the gallery. */
export function OfflineBanner({ forceVisible = false }: { forceVisible?: boolean }) {
  const { colors, spacing } = useTheme();
  const offline = useIsOffline();
  if (!offline && !forceVisible) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(150)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: colors.ink,
          paddingVertical: spacing.xs,
          paddingHorizontal: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <Icon name="cloud-offline-outline" size={16} rawColor={colors.background} />
      <Text variant="small" style={{ color: colors.background }}>
        You are offline. Showing saved data.
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center' },
  stateIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
