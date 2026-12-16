import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

import { toast } from '@/components/ui';

const WINDOW_MS = 2_000;

/**
 * T2.3.5 Android back order: open sheet closes (Sheet handles it) → open drawer closes →
 * stack goes back → on a root screen, "Press back again to exit" within 2s.
 * Mounted in the always-rendered navigator chrome: DrawerContent (users) or AdminTabBar (admin).
 */
/**
 * @param navCanGoBack the side bar / tab bar has an earlier screen to return to
 * @param goHome when given (not on the first screen), back goes there before exiting
 * @param drawerOpen the side bar is open (the navigator closes it); always false for tabs
 */
export function useDoubleBackToExit(navCanGoBack: () => boolean, goHome?: () => void, drawerOpen = false) {
  const lastPress = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) return false; // navigator closes the drawer
      // Navigator pops the stack, or returns to the previous side-bar/tab screen (backBehavior history).
      if (router.canGoBack() || navCanGoBack()) return false;
      if (goHome) {
        goHome();
        return true;
      }
      const now = Date.now();
      if (now - lastPress.current < WINDOW_MS) {
        BackHandler.exitApp();
        return true;
      }
      lastPress.current = now;
      toast.info('Press back again to exit.');
      return true;
    });
    return () => sub.remove();
  }, [drawerOpen, navCanGoBack, goHome]);
}
