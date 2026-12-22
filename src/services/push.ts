import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { type Href, router } from 'expo-router';
import { Platform } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toast } from '@/components/ui';
import { routeForPush } from '@/lib/links';
import { logger } from '@/lib/logger';

import { getPushToken, setPushToken } from './pushToken';

/**
 * T5.1 Push notifications (guide §12, api-contract §14) with expo-notifications.
 * Android: FCM token; the backend sends `notification` + string `data` on the `rks_alerts` channel.
 * iOS (T8.4): raw APNs device token; the backend sends straight to Apple with `aps.alert` and the same
 * string data as top-level keys.
 */

const PRIMER_KEY = 'rks.pushPrimerShown.v1';

/** Same channel IDs as the old app, so the backend keeps working (T5.1.4). */
export async function setupChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('rks_alerts', {
    name: 'Trading Calls & Alerts',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync('default', {
    name: 'General Notifications',
    importance: AndroidImportance.DEFAULT,
  });
}

type PushData = Record<string, string | undefined>;

/**
 * `data` from a delivered/tapped notification: the FCM data map on Android; on iOS the APNs payload's
 * top-level keys (expo-notifications only puts an Expo-format `body` key in content.data there).
 */
export function pushData(n: Notifications.Notification): PushData {
  const trigger = n.request.trigger as {
    remoteMessage?: { data?: PushData };
    payload?: Record<string, unknown>;
  } | null;
  const raw = (trigger?.remoteMessage?.data ??
    trigger?.payload ??
    n.request.content.data ??
    {}) as Record<string, unknown>;
  const out: PushData = {};
  for (const [k, v] of Object.entries(raw)) if (k !== 'aps' && v != null) out[k] = String(v);
  return out;
}

/**
 * T8.4 iOS: which APNs host this build's token belongs to. Dev builds on a device carry a provisioning
 * profile that says so; App Store and TestFlight builds have none (null) and use production. The
 * Simulator has no profile either but only gets sandbox tokens.
 */
async function apnsEnvironment(): Promise<'development' | 'production'> {
  try {
    const env = await Application.getIosPushNotificationServiceEnvironmentAsync();
    if (env) return env;
  } catch (e) {
    logger.warn('push', 'could not read the APNs environment', e);
  }
  return Device.isDevice ? 'production' : 'development';
}

/** T5.1.6 foreground: no system banner; an in-app toast with a "View" action instead. */
export function installForegroundHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  return Notifications.addNotificationReceivedListener((n) => {
    const { title, body } = n.request.content;
    const href = routeForPush(pushData(n));
    toast.info([title, body].filter(Boolean).join(': ') || 'New update', {
      label: 'View',
      onPress: () => router.push(href as Href),
    });
  });
}

/** Open the screen for a tapped notification. */
export function openFromNotification(n: Notifications.Notification) {
  router.push(routeForPush(pushData(n)) as Href);
}

export async function permissionStatus() {
  const p = await Notifications.getPermissionsAsync();
  if (p.status === 'granted') return 'granted';
  // Android reports 'denied' before it has ever asked; canAskAgain tells the two apart.
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export async function primerShown() {
  return (await AsyncStorage.getItem(PRIMER_KEY)) === '1';
}
export async function markPrimerShown() {
  await AsyncStorage.setItem(PRIMER_KEY, '1');
}

export async function requestPermission() {
  const p = await Notifications.requestPermissionsAsync();
  return p.status === 'granted';
}

let registering: Promise<void> | null = null;
/** The token most recently sent (or being sent), so a refresh event for it doesn't send it again. */
let lastSent: string | null = null;

/**
 * T5.1.5 Register this device's push token (FCM on Android, APNs on iOS) with the backend (on login, app start and token refresh).
 * Always sends the real build number: some pushes go only to `appVersionCode >= 19`.
 */
export function registerToken(token?: string): Promise<void> {
  if (registering && !token) return registering;
  const run = (async () => {
    try {
      const t = token ?? (await Notifications.getDevicePushTokenAsync()).data;
      if (typeof t !== 'string' || !t) return;
      lastSent = t;
      const ios = Platform.OS === 'ios';
      await authApi.registerPushToken({
        token: t,
        appVersion: Application.nativeApplicationVersion ?? '0',
        appVersionCode: Number(Application.nativeBuildVersion ?? 0),
        platform: ios ? 'ios' : 'android',
        // T8.4: getDevicePushTokenAsync() gives a raw APNs token on iOS; the backend sends it to Apple.
        ...(ios ? { pushService: 'apns' as const, apnsEnvironment: await apnsEnvironment() } : {}),
      });
      setPushToken(t, () => Notifications.unregisterForNotificationsAsync());
      logger.debug('push', 'token registered');
    } catch (e) {
      lastSent = null;
      logger.warn('push', 'could not register the push token', e);
    }
  })();
  registering = run.finally(() => {
    registering = null;
  });
  return registering;
}

/** FCM rotated the token → register the new one (only while signed in). */
export function installTokenRefresh(isSignedIn: () => boolean) {
  return Notifications.addPushTokenListener((t) => {
    if (!isSignedIn() || typeof t.data !== 'string' || registering) return;
    if (t.data !== lastSent && t.data !== getPushToken()) void registerToken(t.data);
  });
}
