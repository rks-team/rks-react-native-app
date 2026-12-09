import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { getConfigProblems } from '@/config/env';
import { logger } from '@/lib/logger';

// Keep the native splash until the first screen is ready (no artificial delay).
SplashScreen.preventAutoHideAsync();

/**
 * Phase 0b placeholder root layout.
 * Phase 1 adds fonts + ThemeProvider; Phase 2 adds providers, session restore and the role-based drawer.
 */
export default function RootLayout() {
  useEffect(() => {
    getConfigProblems().forEach((problem) => logger.warn('config', problem));
    SplashScreen.hideAsync();
  }, []);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
