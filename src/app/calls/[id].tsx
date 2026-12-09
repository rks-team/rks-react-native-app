import { useLocalSearchParams } from 'expo-router';

import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { Header } from '@/components/ui';

export default function CallDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title={`Call ${id ?? ''}`}
      task="T3.3.2"
      header={<Header title="Call Details" back />}
    />
  );
}
