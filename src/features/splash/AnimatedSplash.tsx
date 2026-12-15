import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme';

const LOGO = require('@/assets/images/splash-icon.png');
const LOGO_DARK = require('@/assets/images/splash-icon-dark.png');

/** Same size as the native splash image (`imageWidth` in app.config.ts). */
const LOGO_SIZE = 200;
const LINE_WIDTH = 120;
const SHINE_WIDTH = 60;

const easeOut = Easing.out(Easing.cubic);
const easeInOut = Easing.inOut(Easing.cubic);

/**
 * Client request 2026-12-15: logo reveal after the native splash (about 1.1s in all).
 * 0–400ms the logo fades in and scales 0.9 → 1; 300–850ms a thin gold line draws under it and a
 * shine passes across it; 850–1150ms the whole layer fades out (logo grows slightly) into the app.
 * It covers the app, which is already rendered underneath, so it adds no loading time.
 * Reduce Motion: a plain 250ms fade.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();

  const logo = useSharedValue(0); // 0 → 1 reveal
  const line = useSharedValue(0); // 0 → 1 gold line width
  const shine = useSharedValue(0); // 0 → 1 across the logo
  const exit = useSharedValue(0); // 0 → 1 fade out

  const [laidOut, setLaidOut] = useState(false);

  // Safety net: never leave the native splash or this layer up if layout or the animation stalls.
  useEffect(() => {
    const t = setTimeout(() => {
      SplashScreen.hide();
      onDone();
    }, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  useEffect(() => {
    if (!laidOut) return;
    // The overlay is on screen: swap the native splash for it.
    SplashScreen.hide();
    const finish = (done?: boolean) => {
      'worklet';
      if (done) scheduleOnRN(onDone);
    };
    if (reduceMotion) {
      logo.value = 1;
      line.value = 1;
      exit.value = withDelay(150, withTiming(1, { duration: 250 }, finish));
      return;
    }
    logo.value = withTiming(1, { duration: 400, easing: easeOut });
    line.value = withDelay(300, withTiming(1, { duration: 450, easing: easeInOut }));
    shine.value = withDelay(300, withTiming(1, { duration: 550, easing: easeInOut }));
    exit.value = withDelay(850, withTiming(1, { duration: 300, easing: easeInOut }, finish));
  }, [laidOut, reduceMotion, onDone, logo, line, shine, exit]);

  const layerStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logo.value,
    transform: [{ scale: 0.9 + 0.1 * logo.value + 0.06 * exit.value }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    width: LINE_WIDTH * line.value,
    opacity: 1 - exit.value,
  }));
  const shineStyle = useAnimatedStyle(() => ({
    opacity: shine.value > 0 && shine.value < 1 ? 1 : 0,
    transform: [
      { translateX: -SHINE_WIDTH * 2 + (LOGO_SIZE + SHINE_WIDTH * 3) * shine.value },
      { rotate: '20deg' },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={() => setLaidOut(true)}
      style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }, layerStyle]}
    >
      <Animated.View style={[styles.logoBox, logoStyle]}>
        <Image source={isDark ? LOGO_DARK : LOGO} style={styles.logo} contentFit="contain" />
        <Animated.View
          style={[
            styles.shine,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.45)' },
            shineStyle,
          ]}
        />
      </Animated.View>
      <View style={styles.lineTrack}>
        <Animated.View style={[styles.line, { backgroundColor: colors.gold }, lineStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
  logoBox: { width: LOGO_SIZE, height: LOGO_SIZE, overflow: 'hidden' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  shine: {
    position: 'absolute',
    top: -LOGO_SIZE / 2,
    left: 0,
    width: SHINE_WIDTH,
    height: LOGO_SIZE * 2,
  },
  lineTrack: { height: 2, width: LINE_WIDTH, alignItems: 'center', marginTop: -16 },
  line: { height: 2, borderRadius: 1 },
});
