import {
  type DrawerContentComponentProps,
  DrawerContentScrollView,
  useDrawerStatus,
} from 'expo-router/drawer';
import { type Href, router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, type IconName, Logo, SebiLine, Text } from '@/components/ui';
import { useSignOut } from '@/features/auth/useSignOut';
import { useLiveQuizEnabled, useWeeklyQuizVisible } from '@/store/featureVisibility';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';

import { useDoubleBackToExit } from './useDoubleBackToExit';

type Item = { route: string; label: string; icon: IconName; activeIcon: IconName };

const HOME: Item = { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' };
const CALLS: Item = { route: 'calls', label: 'Calls', icon: 'pulse-outline', activeIcon: 'pulse' };
const PLANS: Item = { route: 'plans', label: 'Plans', icon: 'layers-outline', activeIcon: 'layers' };
const LIVE_QUIZ: Item = {
  route: 'live-quiz',
  label: 'Live Quiz',
  icon: 'radio-outline',
  activeIcon: 'radio',
};
const WEEKLY_QUIZ: Item = {
  route: 'weekly-quiz',
  label: 'Weekly Quiz',
  icon: 'play-circle-outline',
  activeIcon: 'play-circle',
};
const PROFILE: Item = { route: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' };
const ADMIN: Item = { route: 'admin', label: 'Admin', icon: 'grid-outline', activeIcon: 'grid' };
const POST_CALL: Item = {
  route: 'post-call',
  label: 'Post Call',
  icon: 'create-outline',
  activeIcon: 'create',
};
const MY_PROFILE: Item = { ...PROFILE, label: 'My Profile' };

/** Drawer items by role and live feature switches (flows §1.1, §1.2). Admins get AdminTabs instead. */
function useDrawerItems(): Item[] {
  const role = useSessionStore((s) => s.user?.role);
  const liveQuiz = useLiveQuizEnabled();
  const weeklyQuiz = useWeeklyQuizVisible();
  if (role === 'admin') return [ADMIN, POST_CALL, MY_PROFILE];
  return [
    HOME,
    CALLS,
    PLANS,
    ...(liveQuiz ? [LIVE_QUIZ] : []),
    ...(weeklyQuiz ? [WEEKLY_QUIZ] : []),
    PROFILE,
  ];
}

export function DrawerContent(props: DrawerContentComponentProps) {
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useSessionStore((s) => s.user);
  const items = useDrawerItems();
  const activeRoute = props.state.routes[props.state.index]?.name;
  const signOut = useSignOut();
  const homeRoute = items[0]?.route;
  const { navigation } = props;
  const canGoBack = useCallback(() => navigation.canGoBack(), [navigation]);
  const goHome = useCallback(() => {
    if (homeRoute) navigation.navigate(homeRoute);
  }, [navigation, homeRoute]);
  const drawerOpen = useDrawerStatus() === 'open';
  useDoubleBackToExit(canGoBack, activeRoute !== homeRoute ? goHome : undefined, drawerOpen);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DrawerContentScrollView {...props} contentContainerStyle={{ paddingHorizontal: spacing.md }}>
        <View style={{ gap: spacing.md, paddingVertical: spacing.md }}>
          <Logo size={64} />
          {user ? (
            <View>
              <Text variant="bodyMedium" numberOfLines={1}>
                {user.name}
              </Text>
              {visibleEmail(user) ? (
                <Text variant="small" color="muted" numberOfLines={1}>
                  {visibleEmail(user)}
                </Text>
              ) : null}
            </View>
          ) : (
            <Button title="Sign In" arrow size="sm" onPress={() => router.push('/sign-in' as Href)} />
          )}
        </View>

        <View accessibilityRole="menu" style={{ gap: spacing.xxs }}>
          {items.map((item) => {
            const active = item.route === activeRoute;
            return (
              <Pressable
                key={item.route + item.label}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: active }}
                onPress={() => props.navigation.navigate(item.route)}
                style={({ pressed }) => [
                  styles.item,
                  {
                    borderRadius: radius.pill,
                    paddingHorizontal: spacing.md,
                    gap: spacing.sm,
                    backgroundColor: active ? colors.accentTint : pressed ? colors.surface : 'transparent',
                  },
                ]}
              >
                <Icon
                  name={active ? item.activeIcon : item.icon}
                  size={22}
                  color={active ? 'primary' : 'muted'}
                />
                <Text variant="bodyMedium" color={active ? 'primary' : 'ink'}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </DrawerContentScrollView>

      <View
        style={{
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + spacing.sm,
          gap: spacing.sm,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
        }}
      >
        {user ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              props.navigation.closeDrawer();
              signOut.ask();
            }}
            style={[styles.item, { gap: spacing.sm, paddingHorizontal: spacing.md }]}
          >
            <Icon name="log-out-outline" size={22} color="muted" />
            <Text variant="bodyMedium">Sign Out</Text>
          </Pressable>
        ) : null}
        <SebiLine align="left" />
      </View>
      {signOut.dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
});
