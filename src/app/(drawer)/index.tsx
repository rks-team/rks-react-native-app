import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { NotForAdmin } from '@/components/navigation/Guards';

export default function Screen() {
  return (
    <NotForAdmin>
      <PlaceholderScreen title="Home" task="T3.2 (Landing for guests, Dashboard for users)" />
    </NotForAdmin>
  );
}
