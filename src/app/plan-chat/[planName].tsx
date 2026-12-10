import { useLocalSearchParams } from 'expo-router';

import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { Header } from '@/components/ui';

export default function PlanChatScreen() {
  const { planName } = useLocalSearchParams<{ planName: string }>();
  return (
    <PlaceholderScreen
      title={planName ?? 'Plan chat'}
      task="T3.4.6"
      header={<Header title="Membership Chat" back />}
    />
  );
}
