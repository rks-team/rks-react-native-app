import { useDrawerStatus } from 'expo-router/drawer';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

import { toast } from '@/components/ui';

const WINDOW_MS = 2_000;

/**
 * T2.3.5 Android back order: open sheet closes (Sheet handles it) → open drawer closes →
 * stack goes back → on a drawer root screen, "Press back again to exit" within 2s.
 * Must be used inside the drawer (mounted in DrawerContent, which is always rendered).
 */
export function useDoubleBackToExit() {
  const drawerStatus = useDrawerStatus();
  const lastPress = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerStatus === 'open') return false; // navigator closes the drawer
      if (router.canGoBack()) return false; // navigator pops the stack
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
  }, [drawerStatus]);
}
