import type { DrawerHeaderProps } from 'expo-router/drawer';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Heading, IconButton } from '@/components/ui';
import { useTheme } from '@/theme';

type ScreenHeaderProps = {
  title: string;
  /** Shows the menu button (side bar). Admin tab screens have none. */
  onMenu?: () => void;
  right?: ReactNode;
};

/** Root-screen header: optional menu button, screen title, optional right action (flows §1). */
export function ScreenHeader({ title, onMenu, right }: ScreenHeaderProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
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
      {onMenu ? <IconButton icon="menu" accessibilityLabel="Open menu" size={40} onPress={onMenu} /> : null}
      <Heading variant="section" numberOfLines={1} style={styles.flex}>
        {title}
      </Heading>
      {right}
    </View>
  );
}

/** Header for drawer (user side bar) screens. */
export function DrawerHeader({ navigation, options, route }: DrawerHeaderProps) {
  const { colors } = useTheme();
  const title = typeof options.title === 'string' ? options.title : route.name;
  return (
    <ScreenHeader
      title={title}
      onMenu={() => navigation.openDrawer()}
      right={options.headerRight ? options.headerRight({ tintColor: colors.ink, canGoBack: false }) : null}
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  flex: { flex: 1 },
});
