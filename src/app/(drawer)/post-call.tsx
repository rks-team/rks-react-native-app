import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMutation } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';

import { adminApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { DailyCall } from '@/api/types';
import { ConfirmDialog, IconButton, Sheet, toast } from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { invalidateAdminCalls } from '@/features/admin/adminCache';
import { CallsFeed } from '@/features/calls/CallsFeed';
import { callId } from '@/features/calls/callUtils';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';

/** T4.3 / T4.5 Admin calls feed: tap a call → Reply · Edit · Delete; header + → Post Call. */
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

  const headerExtra = useMemo(
    () => (
      <IconButton
        icon="add"
        accessibilityLabel="Post a call"
        size={40}
        onPress={() => router.push('/admin/call-form' as Href)}
      />
    ),
    [],
  );

  const go = (href: string) => {
    sheet.current?.dismiss();
    router.push(href as Href);
  };
  const id = selected ? callId(selected) : '';

  return (
    <>
      <CallsFeed
        admin
        headerExtra={headerExtra}
        onAdminAction={(c) => {
          setSelected(c);
          sheet.current?.present();
        }}
      />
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
