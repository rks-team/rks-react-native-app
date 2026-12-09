import * as Application from 'expo-application';
import { Image } from 'expo-image';
import { Platform, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { env, getConfigProblems } from '@/config/env';

/**
 * Phase 0b placeholder: confirms the development build runs and shows the active configuration.
 * Replaced by the real Landing/Dashboard in Phase 3.
 */
export default function SetupCheckScreen() {
  const dark = useColorScheme() === 'dark';
  const colors = dark
    ? { bg: '#070E12', ink: '#F8F8F7', muted: '#93A1A9', card: '#0F1B22', border: '#1F2E37' }
    : { bg: '#F8F8F7', ink: '#0A161E', muted: '#5C6870', card: '#FFFFFF', border: '#DCE2E5' };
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
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Image source={require('@/assets/images/rks-logo.png')} style={styles.logo} contentFit="contain" />
        <Text style={[styles.label, { color: colors.muted }]}>SETUP CHECK · PHASE 0B</Text>
        <Text style={[styles.title, { color: colors.ink }]}>RKS app is running.</Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {rows.map(([key, value]) => (
            <View key={key} style={styles.row}>
              <Text style={[styles.key, { color: colors.muted }]}>{key}</Text>
              <Text style={[styles.value, { color: colors.ink }]} selectable>
                {value}
              </Text>
            </View>
          ))}
        </View>

        {problems.length > 0 && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: '#BB1B1B' }]}>
            {problems.map((p) => (
              <Text key={p} style={{ color: '#BB1B1B' }}>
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
  label: { fontSize: 11, letterSpacing: 1.5, textAlign: 'center' },
  title: { fontSize: 26, fontWeight: '500', textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  key: { fontSize: 14 },
  value: { fontSize: 14, flexShrink: 1, textAlign: 'right' },
});
