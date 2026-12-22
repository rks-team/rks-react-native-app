import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { queryClient, wireQueryClientToApp } from '@/api/queryClient';
import { OfflineBanner, toast, ToastHost } from '@/components/ui';
import { getConfigProblems } from '@/config/env';
import { useResumeSigningSession } from '@/features/esign/signingSession';
import { usePendingPaymentRecovery } from '@/features/payments/usePendingPaymentRecovery';
import { useRefreshAfterWebCheckout } from '@/features/payments/useRefreshAfterWebCheckout';
import { usePushSetup } from '@/features/push/usePushSetup';
import { LaunchPopupHost } from '@/features/home/LaunchPopup';
import { AnimatedSplash } from '@/features/splash/AnimatedSplash';
import { logger } from '@/lib/logger';
import { useRefreshUserOnResume } from '@/services/appLifecycle';
import { registerPushTokenSignOut } from '@/services/pushToken';
import { startSocketService } from '@/services/socket';
import { useSessionStore } from '@/store/sessionStore';
import { useThemeStore } from '@/store/themeStore';
import { maxFontScale, ThemeProvider, useBrandFonts, useTheme } from '@/theme';

// Keep the native splash until fonts, theme preference and the session are ready (no artificial delay).
SplashScreen.preventAutoHideAsync();

// Respect the system font scale, but cap it so layouts stay intact (guide §6.3).
type WithDefaultProps = { defaultProps?: { maxFontSizeMultiplier?: number } };
(Text as unknown as WithDefaultProps).defaultProps = { maxFontSizeMultiplier: maxFontScale };
(TextInput as unknown as WithDefaultProps).defaultProps = { maxFontSizeMultiplier: maxFontScale };

wireQueryClientToApp();
registerPushTokenSignOut();

/** Root: providers, splash hold (T2.2.2), app services. Navigation lives in (drawer) and stack routes. */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useBrandFonts();
  const themeHydrated = useThemeStore((s) => s.hydrated);
  const sessionStatus = useSessionStore((s) => s.status);
  const ready = (fontsLoaded || !!fontError) && themeHydrated && sessionStatus !== 'restoring';
  const [splashDone, setSplashDone] = useState(false);
  const onSplashDone = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    getConfigProblems().forEach((problem) => logger.warn('config', problem));
    void useSessionStore.getState().restore();
  }, []);

  useEffect(() => {
    if (fontError) logger.warn('fonts', fontError.message);
  }, [fontError]);

  useEffect(() => {
    if (!ready) return;
    // The native splash is hidden by AnimatedSplash once its logo reveal is on screen.
    startSocketService();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.flex}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <BottomSheetModalProvider>
                <RootStack splashDone={splashDone} />
                <TopOfflineBanner />
              </BottomSheetModalProvider>
              {/* Outside the sheet provider so toasts show above open bottom sheets. */}
              <ToastHost />
              {splashDone ? null : <AnimatedSplash onDone={onSplashDone} />}
            </ThemeProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/** `splashDone`: the launch popup (a native modal) waits until the animated splash has finished. */
function RootStack({ splashDone }: { splashDone: boolean }) {
  const { colors } = useTheme();
  useRefreshUserOnResume();
  useForcedSignOutNotice();
  usePendingPaymentRecovery();
  useRefreshAfterWebCheckout();
  useResumeSigningSession();
  usePushSetup();
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(drawer)" />
        <Stack.Screen name="(auth)" options={{ presentation: 'modal' }} />
        <Stack.Screen name="notifications" options={{ presentation: 'modal' }} />
        <Stack.Screen name="esign" options={{ presentation: 'modal', gestureEnabled: false }} />
      </Stack>
      {splashDone ? <LaunchPopupHost /> : null}
    </>
  );
}

/** T2.1.2: tell the user once when the server ended their session (flows §2). */
function useForcedSignOutNotice() {
  const reason = useSessionStore((s) => s.signedOutReason);
  useEffect(() => {
    if (reason !== 'forced') return;
    toast.info("You've been signed out. Please sign in again.");
    useSessionStore.getState().clearSignedOutReason();
  }, [reason]);
}

/** T2.4.4: offline banner pinned under the status bar, above every screen. */
function TopOfflineBanner() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.banner, { top: insets.top }]}>
      <OfflineBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: { position: 'absolute', left: 0, right: 0 },
});
