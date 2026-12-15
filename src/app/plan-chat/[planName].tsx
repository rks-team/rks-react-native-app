import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, Header, IconButton } from '@/components/ui';
import { PlanChat } from '@/features/plans/PlanChat';
import { useSubscribe } from '@/features/plans/useSubscribe';
import { useBlockScreenCapture } from '@/lib/screenCapture';
import { useTheme } from '@/theme';

/** T3.4.6 Membership Chat route (flows §9.3). */
export default function PlanChatScreen() {
  const { planName = '' } = useLocalSearchParams<{ planName: string }>();
  const { colors } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const subscribe = useSubscribe();
  useBlockScreenCapture('plan-chat');

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Header
        title={planName || 'Membership Chat'}
        back
        right={
          <IconButton
            icon={searchOpen ? 'close' : 'search'}
            accessibilityLabel={searchOpen ? 'Close search' : 'Search messages'}
            size={40}
            onPress={() => setSearchOpen((v) => !v)}
          />
        }
      />
      <View style={{ flex: 1 }}>
        <PlanChat
          planName={planName}
          searchOpen={searchOpen}
          onCloseSearch={() => setSearchOpen(false)}
          forbidden={() => (
            <EmptyState
              icon="lock-closed-outline"
              title="Members only"
              message={`This chat is for active ${planName} members.`}
              actionLabel="Renew"
              onAction={() => void subscribe(planName)}
            />
          )}
        />
      </View>
    </SafeAreaView>
  );
}
