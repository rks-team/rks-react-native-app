import { CallsFeed } from '@/features/calls/CallsFeed';
import { useBlockScreenCapture } from '@/lib/screenCapture';

export default function CallsScreen() {
  useBlockScreenCapture('daily-calls');
  return <CallsFeed />;
}
