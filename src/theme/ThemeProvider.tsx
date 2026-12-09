import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { type ThemePreference, useThemeStore } from '@/store/themeStore';

import { type ColorTokens, darkColors, lightColors } from './colors';
import { borderWidth, motion, radius, spacing } from './tokens';
import { fontFamily, typography } from './typography';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  isDark: boolean;
  colors: ColorTokens;
  typography: typeof typography;
  fontFamily: typeof fontFamily;
  spacing: typeof spacing;
  radius: typeof radius;
  motion: typeof motion;
  borderWidth: number;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const theme = useMemo<Theme>(
    () => ({
      scheme,
      isDark: scheme === 'dark',
      colors: scheme === 'dark' ? darkColors : lightColors,
      typography,
      fontFamily,
      spacing,
      radius,
      motion,
      borderWidth,
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );

  // Root view background (visible behind screens during transitions / keyboard) and Android nav bar.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
    if (Platform.OS === 'android') {
      NavigationBar.setStyle(theme.isDark ? 'dark' : 'light');
    }
  }, [theme.colors.background, theme.isDark]);

  return (
    <ThemeContext.Provider value={theme}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside <ThemeProvider>');
  return theme;
}
