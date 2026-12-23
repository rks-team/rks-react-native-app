import { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * RKS app config (Expo SDK 58).
 * Build variant comes from EXPO_PUBLIC_APP_ENV (set per EAS profile in eas.json, or in .env files locally).
 * All variants use the same store identity (com.nxt.rks) because Firebase, Google sign-in and
 * the Play listing are tied to it. See RKS_APP_BUILD_GUIDE.md §15.
 */
const GOOGLE_IOS_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();
const GOOGLE_IOS_URL_SCHEME = GOOGLE_IOS_CLIENT_ID
  ? `com.googleusercontent.apps.${GOOGLE_IOS_CLIENT_ID.replace('.apps.googleusercontent.com', '')}`
  : '';

const APP_ENV = (process.env.EXPO_PUBLIC_APP_ENV ?? 'development') as
  'development' | 'preview' | 'production';
const IS_PROD = APP_ENV === 'production';

// EAS project (expo.dev/@rajesh2609/rks), created 2026-12-14
const EAS_PROJECT_ID = '3a15cfa0-4536-4bfa-878d-f9fc94ca71ae';

// Brand colours (RKS-Brandbook.pdf): warm white background, dark ground for dark mode.
const BRAND_BACKGROUND = '#F8F8F7';
const BRAND_DARK_GROUND = '#070E12';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  // Launcher label under the icon (client request 2026-12-16). Store listing name is set in Play Console.
  name: IS_PROD ? 'Rajesh Sodhani' : `RKS (${APP_ENV})`,
  slug: 'rks',
  scheme: 'rks',
  version: '1.22', // versionName; old Capacitor app is 1.19, 1.20 = build 21, 1.21 = 22/23, 1.22 = 24
  // OTA updates (EAS Update, docs/ota-updates.md). An update only reaches apps with the same `version`,
  // so raise `version` whenever a store release changes anything native (packages, plugins, permissions, icons).
  runtimeVersion: { policy: 'appVersion' },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  // Generated from the brand logo by `npm run generate:icons` (T1.2.11).
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: 'com.nxt.rks', // confirm with the App Store Connect record (B06)
    // T8.1.1: bump for every App Store Connect upload of the same version (like android.versionCode).
    // Never go below 19: the backend sends the weekly quiz push only to builds >= 19 (both platforms).
    // Starts at 25, after Android's 24. 1.0 (1) was the rejected submission.
    // 25 was refused by App Store Connect (error 90683, missing photo library text).
    buildNumber: '28', // 28 = first iOS build with OTA updates
    supportsTablet: false,
    // T8.3 Sign in with Apple: adds the com.apple.developer.applesignin entitlement (capability on com.nxt.rks, B22).
    usesAppleSignIn: true,
    config: {
      // T8.1.1: the app only uses standard HTTPS/TLS, which is exempt from export compliance.
      // Sets ITSAppUsesNonExemptEncryption = NO so App Store Connect doesn't ask on every upload.
      usesNonExemptEncryption: false,
    },
    // App Store Connect refuses builds whose libraries reference these APIs without a purpose text (90683).
    // The app itself never asks for either permission: photos come from expo-image / expo-video /
    // expo-file-system / Razorpay, location from Razorpay (not opened on iOS, T8.7).
    infoPlist: {
      NSPhotoLibraryUsageDescription:
        'RKS only uses photos you choose yourself, for example to attach one to a post.',
      NSLocationWhenInUseUsageDescription:
        'RKS does not need your location. A payment library included in the app may ask for it during a payment.',
    },
  },
  android: {
    package: 'com.nxt.rks',
    // Firebase (FCM) config from the existing Firebase project; git-ignored, provide it as an EAS file secret.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    versionCode: 25, // 25 = first Android build with OTA updates; old Capacitor app is 1.19 (build 20); 1.20 = 21; 1.21 = 22 (internal only), 23; 1.22 = 24. Bump by hand for every Play upload.
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      monochromeImage: './assets/images/adaptive-icon-monochrome.png',
      backgroundColor: '#FFFFFF',
    },
    // T5.2.5: keep permissions close to the old app (INTERNET, POST_NOTIFICATIONS, VIBRATE, WAKE_LOCK,
    // RECEIVE_BOOT_COMPLETED + what FCM needs). Libraries add these; the app doesn't use them.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      // Added by expo-screen-capture for screenshot detection, which the app doesn't use (it only blocks
      // capture). Play's photo/video policy rejects production releases that declare it (2026-12-15).
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.NFC', // Razorpay (optional)
      'android.permission.READ_BASIC_PHONE_STATE', // Razorpay (optional)
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'android.permission.ACCESS_WIFI_STATE',
      // Launcher badge permissions from ShortcutBadger (expo-notifications)
      'android.permission.READ_APP_BADGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.android.launcher.permission.INSTALL_SHORTCUT',
      'com.android.launcher.permission.UNINSTALL_SHORTCUT',
      'com.android.launcher.permission.READ_SETTINGS',
      'com.android.launcher.permission.WRITE_SETTINGS',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.huawei.android.launcher.permission.CHANGE_BADGE',
      'com.huawei.android.launcher.permission.READ_SETTINGS',
      'com.huawei.android.launcher.permission.WRITE_SETTINGS',
      'com.majeur.launcher.permission.UPDATE_BADGE',
      'com.oppo.launcher.permission.READ_SETTINGS',
      'com.oppo.launcher.permission.WRITE_SETTINGS',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
      'me.everything.badger.permission.BADGE_COUNT_READ',
      'me.everything.badger.permission.BADGE_COUNT_WRITE',
    ],
    // We handle the hardware back button ourselves (close drawer/sheet → back → double-press exit).
    predictiveBackGestureEnabled: false,
  },
  platforms: ['ios', 'android'],
  plugins: [
    'expo-router',
    'expo-apple-authentication',
    // T3.1.5 Google sign-in (B04). iOS needs the reversed iOS client ID as a URL scheme.
    GOOGLE_IOS_URL_SCHEME
      ? ['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }]
      : '@react-native-google-signin/google-signin',
    [
      'expo-notifications',
      {
        // Small status-bar icon: must be white on transparent.
        icon: './assets/images/adaptive-icon-monochrome.png',
        color: '#005B85',
        defaultChannel: 'rks_alerts',
      },
    ],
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
  owner: 'rajesh2609',
  extra: {
    appEnv: APP_ENV,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
