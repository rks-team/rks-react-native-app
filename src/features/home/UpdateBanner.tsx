import { useQuery } from '@tanstack/react-query';
import * as Application from 'expo-application';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { create } from 'zustand';

import { homeApi, queryKeys } from '@/api/endpoints';
import type { AppVersionInfo } from '@/api/types';
import { Button, Icon, Text } from '@/components/ui';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

const PLAY_STORE_URL = 'market://details?id=com.nxt.rks';
const PLAY_WEB_URL = 'https://play.google.com/store/apps/details?id=com.nxt.rks';

/** Dismissed until the next cold start (flows §16): in memory only. */
const useDismissed = create<{ dismissed: boolean; dismiss: () => void }>((set) => ({
  dismissed: false,
  dismiss: () => set({ dismissed: true }),
}));

/** Installed build number (Android versionCode / iOS buildNumber). */
function installedBuild(): number {
  const raw = Application.nativeBuildVersion;
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER; // unknown → never nag
}

export function isUpdateAvailable(info: AppVersionInfo | undefined): boolean {
  if (!info || Platform.OS !== 'android') return false; // iOS hidden until the App Store listing is live
  return Number(info.latestVersionCode) > installedBuild();
}

async function openStore(info: AppVersionInfo) {
  const candidates = [info.updateUrl, PLAY_STORE_URL, info.webUrl, PLAY_WEB_URL].filter(Boolean);
  for (const url of candidates) {
    try {
      await Linking.openURL(url);
      return;
    } catch (e) {
      logger.debug('update', `could not open ${url}`, e);
    }
  }
}

/** T3.2.2: slim "new version" banner at the top of Home (Landing and Dashboard). */
export function UpdateBanner() {
  const { colors, radius, spacing } = useTheme();
  const { dismissed, dismiss } = useDismissed();
  // Shares the Landing query (same key), so Landing doesn't fetch twice.
  const { data } = useQuery({ queryKey: queryKeys.landing, queryFn: homeApi.landing });
  const info = data?.appVersion;
  if (dismissed || !info || !isUpdateAvailable(info)) return null;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.row,
        {
          backgroundColor: colors.accentTint,
          borderRadius: radius.md,
          padding: spacing.sm,
          gap: spacing.sm,
        },
      ]}
    >
      <Icon name="arrow-up-circle-outline" size={22} color="primary" />
      <View style={styles.flex}>
        <Text variant="bodyMedium">A new version is available.</Text>
        {info.latestVersion ? (
          <Text variant="small" color="muted">
            Version {info.latestVersion}
          </Text>
        ) : null}
      </View>
      <Button title="Update" size="sm" onPress={() => void openStore(info)} />
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={12} onPress={dismiss}>
        <Icon name="close" size={20} color="muted" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
