import { Button, Card, EmptyState, Screen } from '@/components/ui';
import { useSignOut } from '@/features/auth/useSignOut';
import { useIsSignedIn } from '@/store/sessionStore';

/** Placeholder until T3.8.1; Sign Out (T3.1.7) already works here. */
export default function ProfileScreen() {
  const signedIn = useIsSignedIn();
  const signOut = useSignOut();
  return (
    <Screen edges={['bottom']}>
      <Card padded={false}>
        <EmptyState
          icon="construct-outline"
          title="Profile"
          message="This screen is built in Phase 3 (profile and account)."
        />
      </Card>
      {signedIn ? <Button title="Sign Out" variant="destructive" fullWidth onPress={signOut.ask} /> : null}
      {signOut.dialog}
    </Screen>
  );
}
