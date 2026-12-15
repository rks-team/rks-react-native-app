import { Image } from 'expo-image';
import { type ReactNode, useEffect, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { Text } from './Text';

export const CREDENTIALS_LINE = 'SEBI REG. INH000011936 · BSE ENLISTED RA #5761';

/** Registration line in mono uppercase: lead with experience and registration (guide §6.6). */
export function SebiLine({ align = 'center' }: { align?: 'left' | 'center' }) {
  return (
    <Text variant="label" color="muted" align={align}>
      {CREDENTIALS_LINE}
    </Text>
  );
}

/**
 * RKS logo: the one light PNG logo (client decision 2026-12-11, no separate dark/vector logo).
 * Dark mode shows it on a rounded white plate so it stays legible.
 */
export function Logo({ size = 96 }: { size?: number }) {
  const { isDark, radius, colors } = useTheme();
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="RKS, Rajesh Kumar Sodhani"
      style={[
        { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
        isDark && { backgroundColor: colors.onAccent, borderRadius: radius.md },
      ]}
    >
      <Image
        source={require('@/assets/images/rks-logo.png')}
        style={{ width: size * 0.92, height: size * 0.92 }}
        contentFit="contain"
      />
    </View>
  );
}

/** Full-round-top arch on goldSoft that frames the founder portrait (guide §6.4). */
export function Arch({ width = 240, children }: { width?: number; children?: ReactNode }) {
  const { colors } = useTheme();
  const height = width * 1.25;
  return (
    <View
      style={[
        styles.arch,
        {
          width,
          height,
          borderTopLeftRadius: width / 2,
          borderTopRightRadius: width / 2,
          backgroundColor: colors.goldSoft,
        },
      ]}
    >
      {children}
    </View>
  );
}

const DEFAULT_TICKER = [
  'Option Calls',
  'Nifty & BankNifty',
  'Stocks',
  'Commodities',
  '36+ Years',
  'Research First',
];

/**
 * Credentials ticker with gold ✦ dividers. Scrolls slowly; static when the user prefers reduced motion
 * (Reanimated respects the system setting).
 */
export function Ticker({ items = DEFAULT_TICKER, speed = 30 }: { items?: string[]; speed?: number }) {
  const { colors, spacing } = useTheme();
  const [contentWidth, setContentWidth] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (!contentWidth) return;
    x.value = 0;
    x.value = withRepeat(
      withTiming(-contentWidth, { duration: (contentWidth / speed) * 1000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [contentWidth, speed, x]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const row = (onLayout?: (e: LayoutChangeEvent) => void) => (
    <View style={styles.tickerRow} onLayout={onLayout}>
      {items.map((item) => (
        <View key={item} style={[styles.tickerRow, { paddingRight: spacing.md, gap: spacing.md }]}>
          <Text variant="small" color="ink">
            {item}
          </Text>
          <Text variant="small" color="gold">
            ✦
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={items.join(', ')}
      style={[styles.ticker, { borderColor: colors.border, paddingVertical: spacing.sm }]}
    >
      <Animated.View style={[styles.tickerRow, animated]} importantForAccessibility="no-hide-descendants">
        {row((e) => setContentWidth(e.nativeEvent.layout.width))}
        {row()}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  arch: { overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', alignSelf: 'center' },
  ticker: {
    overflow: 'hidden',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tickerRow: { flexDirection: 'row', alignItems: 'center' },
});
