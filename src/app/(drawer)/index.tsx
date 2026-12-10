import { NotForAdmin } from '@/components/navigation/Guards';
import { Dashboard } from '@/features/home/Dashboard';
import { Landing } from '@/features/home/Landing';
import { useIsSignedIn } from '@/store/sessionStore';

/** Home: Landing for guests, Dashboard for users; admins are sent to /admin (flows §1, §5). */
export default function HomeScreen() {
  const signedIn = useIsSignedIn();
  return <NotForAdmin>{signedIn ? <Dashboard /> : <Landing />}</NotForAdmin>;
}
