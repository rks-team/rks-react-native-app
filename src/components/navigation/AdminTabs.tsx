import { type BottomTabBarProps, type BottomTabHeaderProps, Tabs } from 'expo-router/tabs';
import { useCallback } from 'react';
import { View } from 'react-native';

import { TabBar, type TabItem, Text } from '@/components/ui';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

import { ScreenHeader } from './DrawerHeader';
import { useDoubleBackToExit } from './useDoubleBackToExit';

/** Admin bottom tabs (client request 2026-12-16). Users keep the side bar. */
const ADMIN_TABS: TabItem[] = [
  { key: 'admin', label: 'Admin', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'post-call', label: 'Post Call', icon: 'create-outline', activeIcon: 'create' },
  { key: 'profile', label: 'My Profile', icon: 'person-outline', activeIcon: 'person' },
];
const HOME_TAB = ADMIN_TABS[0]!.key;

function AdminTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const active = state.routes[state.index];
  const activeKey = active?.name ?? HOME_TAB;
  const keyOf = useCallback((name: string) => state.routes.find((r) => r.name === name)?.key, [state.routes]);
  // Screen-level navigation of the focused tab: canGoBack covers the tab history (backBehavior history).
  const activeNav = active ? descriptors[active.key]?.navigation : undefined;
  const canGoBack = useCallback(() => activeNav?.canGoBack() ?? false, [activeNav]);
  const goHome = useCallback(() => {
    const key = keyOf(HOME_TAB);
    if (key) navigateToTab(key);
  }, [keyOf, navigateToTab]);
  useDoubleBackToExit(canGoBack, activeKey !== HOME_TAB ? goHome : undefined);

  return (
    <TabBar
      items={ADMIN_TABS}
      activeKey={activeKey}
      onPress={(name) => {
        const key = keyOf(name);
        if (!key) return;
        const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
        if (name !== activeKey && !event.defaultPrevented) navigateToTab(key);
      }}
    />
  );
}

function AdminTabHeader({ options, route }: BottomTabHeaderProps) {
  const { colors } = useTheme();
  const title = typeof options.title === 'string' ? options.title : route.name;
  const isDemo = useSessionStore((s) => s.user?.isDemo === true);
  return (
    <>
      <ScreenHeader
        title={title}
        right={options.headerRight ? options.headerRight({ tintColor: colors.ink, canGoBack: false }) : null}
      />
      {isDemo ? <DemoBanner /> : null}
    </>
  );
}

/** Apple App Review demo admin: the server refuses every change (DEMO_READ_ONLY). */
function DemoBanner() {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="text"
      style={{ backgroundColor: colors.goldSoft, paddingHorizontal: 16, paddingVertical: 8 }}
    >
      <Text variant="small" align="center">
        Demo admin – read only. Changes are turned off.
      </Text>
    </View>
  );
}

/** Same routes as the user side bar; the user-only ones are hidden. The first screen is the initial tab. */
export function AdminTabs() {
  const { colors } = useTheme();
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <AdminTabBar {...props} />}
      screenOptions={{
        header: (props) => <AdminTabHeader {...props} />,
        sceneStyle: { backgroundColor: colors.background },
        // Post Call has a composer at the bottom: let the keyboard cover the tab bar, not the input.
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="admin" options={{ title: 'Admin' }} />
      <Tabs.Screen name="post-call" options={{ title: 'Post Call' }} />
      <Tabs.Screen name="profile" options={{ title: 'My Profile' }} />
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="calls" options={{ href: null }} />
      <Tabs.Screen name="plans" options={{ href: null }} />
      <Tabs.Screen name="live-quiz" options={{ href: null }} />
      <Tabs.Screen name="weekly-quiz" options={{ href: null }} />
    </Tabs>
  );
}
