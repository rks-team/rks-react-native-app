import type { DrawerHeaderProps } from 'expo-router/drawer';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Heading, IconButton } from '@/components/ui';
import { useTheme } from '@/theme';

/** Header for drawer screens: menu button, screen title, optional right action (flows §1). */
export function DrawerHeader({ navigation, options, route }: DrawerHeaderProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const title = typeof options.title === 'string' ? options.title : route.name;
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
      <IconButton
        icon="menu"
        accessibilityLabel="Open menu"
        size={40}
        onPress={() => navigation.openDrawer()}
      />
      <Heading variant="section" numberOfLines={1} style={styles.flex}>
        {title}
      </Heading>
      {options.headerRight ? options.headerRight({ tintColor: colors.ink, canGoBack: false }) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  flex: { flex: 1 },
});
