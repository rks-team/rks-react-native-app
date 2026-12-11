import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput as RNTextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { adminApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { ChatMessage } from '@/api/types';
import { ConfirmDialog, EmptyState, Header, Icon, IconButton, Sheet, Text, toast } from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { PlanChat } from '@/features/plans/PlanChat';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';
import { useTheme } from '@/theme';

/** T4.10 Admin Plan Chat (flows §12.4): same thread as members see, plus a composer and message actions. */
export default function AdminPlanChatScreen() {
  return (
    <AdminOnly>
      <AdminPlanChat />
    </AdminOnly>
  );
}

type Draft = { kind: 'new' } | { kind: 'reply'; to: ChatMessage } | { kind: 'edit'; message: ChatMessage };

function AdminPlanChat() {
  const { planName = '' } = useLocalSearchParams<{ planName: string }>();
  const { colors, radius, spacing, typography } = useTheme();
  const qc = useQueryClient();
  const sheet = useRef<BottomSheetModal>(null);
  const input = useRef<ComponentRef<typeof RNTextInput>>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [draft, setDraft] = useState<Draft>({ kind: 'new' });
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const refresh = () => void qc.invalidateQueries({ queryKey: queryKeys.chat(planName) });

  const send = useMutation({
    mutationFn: () => {
      const content = text.trim();
      if (draft.kind === 'edit') return adminApi.editChat(draft.message._id, content);
      return adminApi.postChat({
        planName,
        content,
        replyTo: draft.kind === 'reply' ? draft.to._id : undefined,
      });
    },
    onSuccess: () => {
      setText('');
      setDraft({ kind: 'new' });
      refresh();
    },
    onError: (e) => toast.error(toApiError(e).message),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.deleteChat(id),
    onSuccess: () => {
      setDeleting(false);
      refresh();
      toast.success('Message deleted.');
    },
    onError: (e) => {
      setDeleting(false);
      toast.error(toApiError(e).message);
    },
  });

  function start(next: Draft) {
    sheet.current?.dismiss();
    setDraft(next);
    setText(next.kind === 'edit' ? next.message.content : '');
    setTimeout(() => input.current?.focus(), 250);
  }

  const banner =
    draft.kind === 'reply'
      ? `Replying to: ${draft.to.content}`
      : draft.kind === 'edit'
        ? 'Editing message'
        : null;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Header
        title={planName || 'Plan Chat'}
        back
        right={
          <IconButton
            icon={searchOpen ? 'close' : 'search'}
            accessibilityLabel={searchOpen ? 'Close search' : 'Search messages'}
            size={40}
            onPress={() => setSearchOpen((v) => !v)}
          />
        }
      />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.flex}>
          <PlanChat
            planName={planName}
            searchOpen={searchOpen}
            onCloseSearch={() => setSearchOpen(false)}
            forbidden={(m) => <EmptyState icon="alert-circle-outline" title="Chat unavailable" message={m} />}
            onMessagePress={(m) => {
              setSelected(m);
              sheet.current?.present();
            }}
          />
        </View>

        {!searchOpen ? (
          <View
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: spacing.sm,
              gap: spacing.xs,
            }}
          >
            {banner ? (
              <View style={[styles.row, { gap: spacing.sm, paddingHorizontal: spacing.xs }]}>
                <Text variant="small" color="primary" numberOfLines={1} style={styles.flex}>
                  {banner}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel"
                  hitSlop={8}
                  onPress={() => {
                    setDraft({ kind: 'new' });
                    setText('');
                  }}
                >
                  <Icon name="close" size={18} color="muted" />
                </Pressable>
              </View>
            ) : null}
            <View style={[styles.row, { gap: spacing.sm }]}>
              <RNTextInput
                ref={input}
                value={text}
                onChangeText={setText}
                placeholder="Write a message"
                placeholderTextColor={colors.muted}
                multiline
                accessibilityLabel="Message"
                style={[
                  typography.body,
                  styles.flex,
                  {
                    color: colors.ink,
                    maxHeight: 120,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.button,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    backgroundColor: colors.background,
                  },
                ]}
              />
              <IconButton
                icon={draft.kind === 'edit' ? 'checkmark' : 'send'}
                accessibilityLabel={draft.kind === 'edit' ? 'Save edit' : 'Send'}
                size={44}
                disabled={!text.trim() || send.isPending}
                onPress={() => send.mutate()}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <Sheet ref={sheet} title="Message">
        <MenuGroup>
          <MenuRow
            icon="arrow-undo-outline"
            label="Reply"
            onPress={() => selected && start({ kind: 'reply', to: selected })}
          />
          <MenuRow
            icon="create-outline"
            label="Edit"
            onPress={() => selected && start({ kind: 'edit', message: selected })}
          />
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
        title="Delete this message?"
        message="Members will see “This message was deleted.”"
        confirmLabel="Delete"
        destructive
        loading={del.isPending}
        onConfirm={() => selected && del.mutate(selected._id)}
        onCancel={() => setDeleting(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
