import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, TextInput } from 'react-native';

import { getConfigProblems } from '@/config/env';
import { logger } from '@/lib/logger';
import { useThemeStore } from '@/store/themeStore';
import { maxFontScale, ThemeProvider, useBrandFonts, useTheme } from '@/theme';

// Keep the native splash until fonts and the theme preference are ready (no artificial delay).
SplashScreen.preventAutoHideAsync();

// Respect the system font scale, but cap it so layouts stay intact (guide §6.3).
type WithDefaultProps = { defaultProps?: { maxFontSizeMultiplier?: number } };
(Text as unknown as WithDefaultProps).defaultProps = { maxFontSizeMultiplier: maxFontScale };
(TextInput as unknown as WithDefaultProps).defaultProps = { maxFontSizeMultiplier: maxFontScale };

/**
 * Root layout: fonts + theme. Phase 2 adds providers, session restore and the role-based drawer.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useBrandFonts();
  const themeHydrated = useThemeStore((s) => s.hydrated);
  const ready = (fontsLoaded || !!fontError) && themeHydrated;

  useEffect(() => {
    getConfigProblems().forEach((problem) => logger.warn('config', problem));
  }, []);

  useEffect(() => {
    if (fontError) logger.warn('fonts', fontError.message);
  }, [fontError]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider>
      <RootStack />
    </ThemeProvider>
  );
}

function RootStack() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
  );
}
