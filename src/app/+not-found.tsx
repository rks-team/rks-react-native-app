import { type Href, router } from 'expo-router';

import { Card, ErrorState, Header, Screen } from '@/components/ui';

/** Unknown deep links land here instead of a blank screen. */
export default function NotFoundScreen() {
  return (
    <Screen edges={['bottom']} header={<Header title="Not Found" back />}>
      <Card padded={false}>
        <ErrorState
          title="This page does not exist"
          message="The link may be old or mistyped."
          actionLabel="Go Home"
          onAction={() => router.replace('/' as Href)}
        />
      </Card>
    </Screen>
  );
}
