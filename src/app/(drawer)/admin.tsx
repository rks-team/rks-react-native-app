import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { AdminOnly } from '@/components/navigation/Guards';

export default function Screen() {
  return (
    <AdminOnly>
      <PlaceholderScreen title="Admin Dashboard" task="Phase 4 (admin)" />
    </AdminOnly>
  );
}
