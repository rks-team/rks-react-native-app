import { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * RKS app config (Expo SDK 58).
 * Build variant comes from EXPO_PUBLIC_APP_ENV (set per EAS profile in eas.json, or in .env files locally).
 * All variants use the same store identity (com.nxt.rks) because Firebase, Google sign-in and
 * the Play listing are tied to it. See RKS_APP_BUILD_GUIDE.md §15.
 */
const APP_ENV = (process.env.EXPO_PUBLIC_APP_ENV ?? 'development') as
  'development' | 'preview' | 'production';
const IS_PROD = APP_ENV === 'production';

// Brand colours (RKS-Brandbook.pdf): warm white background, dark ground for dark mode.
const BRAND_BACKGROUND = '#F8F8F7';
const BRAND_DARK_GROUND = '#070E12';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PROD ? 'RKS' : `RKS (${APP_ENV})`,
  slug: 'rks',
  scheme: 'rks',
  version: '2.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  // Generated from the brand logo by `npm run generate:icons` (T1.2.11).
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: 'com.nxt.rks', // confirm with the App Store Connect record (B06)
    buildNumber: '1',
    supportsTablet: false,
  },
  android: {
    package: 'com.nxt.rks',
    versionCode: 21, // old Capacitor app is 1.19 (build 20)
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      monochromeImage: './assets/images/adaptive-icon-monochrome.png',
      backgroundColor: '#FFFFFF',
    },
    // We handle the hardware back button ourselves (close drawer/sheet → back → double-press exit).
    predictiveBackGestureEnabled: false,
  },
  platforms: ['ios', 'android'],
  plugins: [
    'expo-router',
    [
      'expo-build-properties',
      {
        android: {
          // Cleartext HTTP only outside production (local backend on http://<LAN IP>:<port>).
          usesCleartextTraffic: !IS_PROD,
          // Razorpay SDK (T3.5.1): keep its classes and JS bridge in minified release builds.
          extraProguardRules: [
            '-keepattributes *Annotation*',
            '-dontwarn com.razorpay.**',
            '-keep class com.razorpay.** {*;}',
            '-optimizations !method/inlining/',
            '-keepclasseswithmembers class * { public void onPayment*(...); }',
          ].join('\n'),
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        backgroundColor: BRAND_BACKGROUND,
        dark: {
          image: './assets/images/splash-icon-dark.png',
          backgroundColor: BRAND_DARK_GROUND,
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
  },
});
