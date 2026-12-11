import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Heading, Icon, Screen, Text } from '@/components/ui';
import { markPrimerShown, registerToken, requestPermission } from '@/services/push';
import { useTheme } from '@/theme';

/** T5.1.3 Notification explanation, shown once after sign-in before the system prompt. */
export default function NotificationsPrimerScreen() {
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);

  async function allow() {
    setBusy(true);
    await markPrimerShown();
    if (await requestPermission()) void registerToken();
    setBusy(false);
    router.back();
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      contentStyle={{ flexGrow: 1, justifyContent: 'center', gap: spacing.lg }}
    >
      <View style={{ alignItems: 'center', gap: spacing.md }}>
        <Icon name="notifications-outline" size={56} color="primary" />
        <Heading variant="title" align="center">
          Know when a call is posted
        </Heading>
        <Text color="muted" align="center">
          Get a notification for new trading calls, follow-up updates and the weekly quiz. You can change this
          any time in your phone’s settings.
        </Text>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button title="Turn On Notifications" fullWidth loading={busy} onPress={() => void allow()} />
        <Button
          title="Not Now"
          variant="ghost"
          fullWidth
          disabled={busy}
          onPress={() => {
            void markPrimerShown();
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}
