import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMutation } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

import { adminApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { DailyCall } from '@/api/types';
import { ConfirmDialog, Sheet, toast } from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { invalidateAdminCalls } from '@/features/admin/adminCache';
import { CallsFeed } from '@/features/calls/CallsFeed';
import { callId } from '@/features/calls/callUtils';
import { MessageComposer } from '@/features/calls/MessageComposer';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';

/**
 * T4.3 / T4.5 Admin calls feed: tap a call → Reply · Edit · Delete.
 * Bottom composer (as in the 1.19 app): + → Post Call form, text box → plain message to all users.
 */
export default function PostCallScreen() {
  return (
    <AdminOnly>
      <AdminCalls />
    </AdminOnly>
  );
}

function AdminCalls() {
  const sheet = useRef<BottomSheetModal>(null);
  const [selected, setSelected] = useState<DailyCall | null>(null);
  const [deleting, setDeleting] = useState(false);

  const del = useMutation({
    mutationFn: (id: string) => adminApi.deleteCall(id),
    onSuccess: () => {
      setDeleting(false);
      invalidateAdminCalls();
      toast.success('Deleted.');
    },
    onError: (e) => {
      setDeleting(false);
      toast.error(toApiError(e).message);
    },
  });

  // The drawer header sits above this screen; the keyboard offset must include it.
  const headerHeight = useHeaderHeight();

  const go = (href: string) => {
    sheet.current?.dismiss();
    router.push(href as Href);
  };
  const id = selected ? callId(selected) : '';

  return (
    <>
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <CallsFeed
          admin
          onAdminAction={(c) => {
            setSelected(c);
            sheet.current?.present();
          }}
          Footer={Composer}
        />
      </KeyboardAvoidingView>
      <Sheet ref={sheet} title={selected?.title ?? 'Call'}>
        <MenuGroup>
          <MenuRow
            icon="arrow-undo-outline"
            label="Reply"
            onPress={() => go(`/admin/call-form?replyTo=${id}`)}
          />
          <MenuRow icon="create-outline" label="Edit" onPress={() => go(`/admin/call-form?id=${id}`)} />
          <MenuRow
            icon="trash-outline"
            label="Delete"
            destructive
            onPress={() => {
              sheet.current?.dismiss();
              setDeleting(true);
            }}
          />
        </MenuGroup>
      </Sheet>
      <ConfirmDialog
        visible={deleting}
        title="Delete this item?"
        message={`“${selected?.title ?? ''}” is removed from every user's feed.`}
        confirmLabel="Delete"
        destructive
        loading={del.isPending}
        onConfirm={() => del.mutate(id)}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}

function Composer({ scrollToLatest }: { scrollToLatest: () => void }) {
  return <MessageComposer onSent={scrollToLatest} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
