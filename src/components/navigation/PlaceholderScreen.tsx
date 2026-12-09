import { Card, EmptyState, Screen } from '@/components/ui';

/** Temporary body for routes whose feature is built in Phase 3/4 (navigation is real; content is not). */
export function PlaceholderScreen({
  title,
  task,
  header,
}: {
  title: string;
  task: string;
  header?: React.ReactNode;
}) {
  return (
    <Screen edges={['bottom']} header={header}>
      <Card padded={false}>
        <EmptyState icon="construct-outline" title={title} message={`This screen is built in ${task}.`} />
      </Card>
    </Screen>
  );
}
