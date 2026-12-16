import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View, type ViewStyle } from 'react-native';
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
import { type Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { IconButton } from './Button';
import { Icon, type IconName } from './Icon';
import { Heading, Text } from './Text';

type ScreenProps = {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). Set false for FlashList screens. */
  scroll?: boolean;
  /** Pull-to-refresh, only with scroll. */
  refreshing?: boolean;
  onRefresh?: () => void;
  header?: ReactNode;
  /** Pinned at the bottom (e.g. primary action). */
  footer?: ReactNode;
  edges?: Edge[];
  padded?: boolean;
  contentStyle?: ViewStyle;
};

/** Space kept between the keyboard and the focused field. */
const KEYBOARD_GAP = 24;

/** Safe-area screen container with theme background, side padding 20 and keyboard avoidance. */
export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  header,
  footer,
  edges = ['top', 'bottom'],
  padded = true,
  contentStyle,
}: ScreenProps) {
  const { colors, spacing } = useTheme();
  const pad: ViewStyle = { paddingHorizontal: padded ? spacing.screen : 0, gap: spacing.md };
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);
  // The safe area already pads below the footer; don't lift it by that amount again over the keyboard.
  const bottomInset = edges.includes('bottom') ? insets.bottom : 0;
  const footerView = footer ? (
    <View
      onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
      style={{
        paddingHorizontal: spacing.screen,
        paddingVertical: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
        backgroundColor: colors.background,
      }}
    >
      {footer}
    </View>
  ) : null;

  return (
    <SafeAreaView
      edges={header ? edges.filter((e) => e !== 'top') : edges}
      style={[styles.flex, { backgroundColor: colors.background }]}
    >
      {header}
      {scroll ? (
        <>
          {/* Scrolls the focused field above the keyboard (Android is edge-to-edge, so the window
              no longer resizes for it). The footer rides on top of the keyboard. */}
          <KeyboardAwareScrollView
            style={styles.flex}
            bottomOffset={KEYBOARD_GAP + footerHeight}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[pad, { paddingVertical: spacing.md }, contentStyle]}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={!!refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                  progressBackgroundColor={colors.surface}
                />
              ) : undefined
            }
          >
            {children}
          </KeyboardAwareScrollView>
          {footerView ? (
            <KeyboardStickyView offset={{ closed: 0, opened: bottomInset }}>{footerView}</KeyboardStickyView>
          ) : null}
        </>
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <View style={[styles.flex, pad, contentStyle]}>{children}</View>
          {footerView}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

type HeaderProps = {
  title?: string;
  /** Show the back button (default: when the router can go back). */
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
};

/** Screen header: round back button, title, optional right actions. */
export function Header({ title, back, onBack, right }: HeaderProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const showBack = back ?? router.canGoBack();
  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: insets.top + spacing.xs,
          paddingHorizontal: spacing.screen,
          paddingBottom: spacing.xs,
          gap: spacing.sm,
          backgroundColor: colors.background,
        },
      ]}
    >
      {showBack ? (
        <IconButton
          icon="arrow-back"
          accessibilityLabel="Go back"
          onPress={onBack ?? (() => router.back())}
          size={40}
        />
      ) : null}
      <View style={styles.flex}>
        {title ? (
          <Heading variant="section" numberOfLines={1}>
            {title}
          </Heading>
        ) : null}
      </View>
      {right ? <View style={[styles.row, { gap: spacing.xs }]}>{right}</View> : null}
    </View>
  );
}

export type TabItem = { key: string; label: string; icon: IconName; activeIcon?: IconName; badge?: number };

type TabBarProps = {
  items: TabItem[];
  activeKey: string;
  onPress: (key: string) => void;
};

/**
 * Bottom tab bar (presentational). Phase 2 wires it to Expo Router tabs via `tabBar={...}`.
 * Active tab uses the brand blue (guide §6.2).
 */
export function TabBar({ items, activeKey, onPress }: TabBarProps) {
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.tabBar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, spacing.xs),
        },
      ]}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.badge ? `${item.label}, ${item.badge} new` : item.label}
            onPress={() => onPress(item.key)}
            style={styles.tab}
          >
            <View
              style={[
                styles.tabIcon,
                { backgroundColor: active ? colors.accentTint : 'transparent', borderRadius: radius.pill },
              ]}
            >
              <Icon
                name={active ? (item.activeIcon ?? item.icon) : item.icon}
                size={22}
                color={active ? 'primary' : 'muted'}
              />
              {item.badge ? (
                <View
                  style={[styles.tabBadge, { backgroundColor: colors.error, borderColor: colors.surface }]}
                >
                  <Text variant="nav" style={{ color: colors.onAccent, fontSize: 10, lineHeight: 14 }}>
                    {item.badge > 9 ? '9+' : item.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="nav" color={active ? 'primary' : 'muted'}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Section heading with optional mono index (`/01`) and trailing action. */
export function SectionHeader({
  title,
  index,
  action,
}: {
  title: string;
  index?: string;
  action?: ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.xs, justifyContent: 'space-between' }]}>
      <View style={[styles.row, { gap: spacing.xs, flex: 1 }]}>
        {index ? (
          <Text variant="label" color="muted">
            {index}
          </Text>
        ) : null}
        <Heading variant="section">{title}</Heading>
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  tabBar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48 },
  tabIcon: { paddingHorizontal: 16, paddingVertical: 4 },
  tabBadge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
});
