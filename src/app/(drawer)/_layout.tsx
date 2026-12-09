import { Drawer } from 'expo-router/drawer';

import { DrawerContent } from '@/components/navigation/DrawerContent';
import { DrawerHeader } from '@/components/navigation/DrawerHeader';
import { useTheme } from '@/theme';

/**
 * Side bar navigation (client decision, flows §1). Items are chosen by role and feature switches
 * in DrawerContent; every drawer route is registered here with its title.
 */
export default function DrawerLayout() {
  const { colors } = useTheme();
  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      backBehavior="none"
      screenOptions={{
        header: (props) => <DrawerHeader {...props} />,
        drawerType: 'front',
        drawerStyle: { backgroundColor: colors.background, width: 300 },
        overlayColor: colors.overlay,
        sceneStyle: { backgroundColor: colors.background },
        swipeEdgeWidth: 32,
      }}
    >
      <Drawer.Screen name="index" options={{ title: 'Home' }} />
      <Drawer.Screen name="calls" options={{ title: 'Calls' }} />
      <Drawer.Screen name="plans" options={{ title: 'Plans' }} />
      <Drawer.Screen name="live-quiz" options={{ title: 'Live Quiz' }} />
      <Drawer.Screen name="weekly-quiz" options={{ title: 'Weekly Quiz' }} />
      <Drawer.Screen name="profile" options={{ title: 'Profile' }} />
      <Drawer.Screen name="admin" options={{ title: 'Admin' }} />
      <Drawer.Screen name="post-call" options={{ title: 'Post Call' }} />
    </Drawer>
  );
}
