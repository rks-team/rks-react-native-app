import * as Application from 'expo-application';
import { Image } from 'expo-image';
import { type Href, router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { env, getConfigProblems } from '@/config/env';
import type { ThemePreference } from '@/store/themeStore';
import { useTheme } from '@/theme';

const PREFERENCES: ThemePreference[] = ['system', 'light', 'dark'];

/**
 * Phase 0b placeholder: confirms the development build runs and shows the active configuration.
 * Replaced by the real Landing/Dashboard in Phase 3.
 */
export default function SetupCheckScreen() {
  const { colors, typography, fontFamily, radius, preference, setPreference } = useTheme();
  const problems = getConfigProblems();

  const rows: [string, string][] = [
    [
      'App',
      `${Application.applicationName ?? 'RKS'} ${Application.nativeApplicationVersion ?? '?'} (${Application.nativeBuildVersion ?? '?'})`,
    ],
    ['Package', Application.applicationId ?? '?'],
    ['Platform', `${Platform.OS} ${Platform.Version}`],
    ['Environment', env.appEnv],
    ['API', env.apiUrl],
    ['Razorpay key', env.razorpayKeyId ? `${env.razorpayKeyId.slice(0, 9)}…` : 'not set'],
    ['Digio', env.digioEnv],
  ];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Image source={require('@/assets/images/rks-logo.png')} style={styles.logo} contentFit="contain" />
        <Text style={[typography.label, styles.center, { color: colors.muted }]}>SETUP CHECK · PHASE 1</Text>
        <Text style={[typography.title, styles.center, { color: colors.ink }]}>
          RKS app is <Text style={{ fontFamily: fontFamily.serifItalic, color: colors.gold }}>running</Text>.
        </Text>

        <View style={[styles.segment, { borderColor: colors.border, borderRadius: radius.pill }]}>
          {PREFERENCES.map((p) => {
            const active = p === preference;
            return (
              <Pressable
                key={p}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setPreference(p)}
                style={[
                  styles.segmentItem,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.buttonPrimaryBg : 'transparent',
                  },
                ]}
              >
                <Text style={[typography.button, { color: active ? colors.buttonPrimaryText : colors.ink }]}>
                  {p[0]!.toUpperCase() + p.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {rows.map(([key, value]) => (
            <View key={key} style={styles.row}>
              <Text style={[typography.small, { color: colors.muted }]}>{key}</Text>
              <Text style={[typography.small, styles.value, { color: colors.ink }]} selectable>
                {value}
              </Text>
            </View>
          ))}
        </View>

        {__DEV__ ? (
          <Button
            title="Component Gallery"
            arrow
            fullWidth
            onPress={() => router.push('/dev/gallery' as Href)}
          />
        ) : null}

        {problems.length > 0 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.error }]}>
            {problems.map((p) => (
              <Text key={p} style={{ color: colors.error }}>
                {p}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, gap: 16 },
  logo: { width: 120, height: 120, alignSelf: 'center', marginTop: 24 },
  center: { textAlign: 'center' },
  segment: { flexDirection: 'row', borderWidth: 1, padding: 4, alignSelf: 'center' },
  segmentItem: { paddingHorizontal: 18, paddingVertical: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  value: { flexShrink: 1, textAlign: 'right' },
});
