import { Drawer } from 'expo-router/drawer';
import { useWindowDimensions } from 'react-native';

import { AdminTabs } from '@/components/navigation/AdminTabs';
import { DrawerContent } from '@/components/navigation/DrawerContent';
import { DrawerHeader } from '@/components/navigation/DrawerHeader';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/**
 * Users (and guests): side bar navigation (client decision, flows §1). Items are chosen by feature
 * switches in DrawerContent; every drawer route is registered here with its title.
 * Admins: bottom tabs over the same routes (client request 2026-12-16), see AdminTabs.
 */
export default function DrawerLayout() {
  const isAdmin = useSessionStore((s) => s.user?.role === 'admin');
  return isAdmin ? <AdminTabs /> : <UserDrawer />;
}

function UserDrawer() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      // Back returns to the previous side-bar screen (client request 2026-12-11).
      backBehavior="history"
      screenOptions={{
        header: (props) => <DrawerHeader {...props} />,
        drawerType: 'front',
        drawerStyle: { backgroundColor: colors.background, width: 300 },
        overlayColor: colors.overlay,
        sceneStyle: { backgroundColor: colors.background },
        // Swipe right from anywhere on the screen opens the side bar (client request 2026-12-11).
        swipeEdgeWidth: width,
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
