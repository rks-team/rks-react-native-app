import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { chatApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { ChatMessage } from '@/api/types';
import { EmptyState, ErrorState, Icon, SkeletonCard, Text, TextInput } from '@/components/ui';
import { DaySeparator } from '@/features/calls/CallBubble';
import { formatDayLabel, formatTime, IST } from '@/lib/format';
import { useTheme } from '@/theme';
import { formatInTimeZone } from 'date-fns-tz';

import { useLiveUpdates } from '@/features/realtime/useLiveUpdates';

const PAGE_SIZE = 30;
const SEARCH_LIMIT = 50;
/** flows §9.3: load older pages until a reply's original is found, at most 5. */
const MAX_JUMP_PAGES = 5;

const dayKey = (iso: string) => formatInTimeZone(new Date(iso), IST, 'yyyy-MM-dd');

/** Pages arrive oldest → newest; the inverted list wants newest first, no duplicates. */
function flatten(pages: ChatMessage[][] | undefined): ChatMessage[] {
  const seen = new Set<string>();
  const out: ChatMessage[] = [];
  for (const page of pages ?? []) {
    for (let i = page.length - 1; i >= 0; i -= 1) {
      const m = page[i]!;
      if (seen.has(m._id)) continue;
      seen.add(m._id);
      out.push(m);
    }
  }
  return out;
}

/**
 * T3.4.6 Membership Chat (flows §9.3): read-only, newest at the bottom, older pages on scroll up,
 * reply quotes jump to the original, search mode. Live via socket events; also refreshes on focus and reconnect.
 * `onForbidden` is shown when the user is not an active member (403).
 */
export function PlanChat({
  planName,
  searchOpen,
  onCloseSearch,
  forbidden,
  onMessagePress,
}: {
  planName: string;
  searchOpen: boolean;
  onCloseSearch: () => void;
  forbidden: (message: string) => React.ReactNode;
  /** Admin (T4.10): tap a message for Reply · Edit · Delete. */
  onMessagePress?: (message: ChatMessage) => void;
}) {
  const { colors, spacing } = useTheme();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const feed = useInfiniteQuery({
    queryKey: queryKeys.chat(planName),
    queryFn: ({ pageParam }) => chatApi.list(planName, { limit: PAGE_SIZE, beforeId: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < PAGE_SIZE ? undefined : last[0]?._id),
    retry: (count, e) => toApiError(e).status !== 403 && count < 2,
  });
  const items = useMemo(() => flatten(feed.data?.pages), [feed.data]);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Realtime: new / edited / deleted message in this plan → refetch (members only, server-checked).
  useLiveUpdates<{ planName: string }>({
    room: { join: 'join_plan_chat', leave: 'leave_plan_chat', payload: { planName } },
    event: 'chat_message_changed',
    accept: (p) => p.planName === planName,
    onChange: () => void feed.refetch(),
    enabled: !feed.isError,
  });
  const [pulling, setPulling] = useState(false);
  const onPullRefresh = async () => {
    setPulling(true);
    await feed.refetch();
    setPulling(false);
  };

  const { refetch } = feed;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const [highlightId, setHighlightId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const jumpTo = useCallback(
    async (id: string) => {
      let list = itemsRef.current;
      let index = list.findIndex((m) => m._id === id);
      for (let pages = 0; index < 0 && pages < MAX_JUMP_PAGES; pages += 1) {
        const result = await feed.fetchNextPage();
        list = flatten(result.data?.pages);
        index = list.findIndex((m) => m._id === id);
        if (!result.hasNextPage) break;
      }
      if (index < 0) return false;
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        setHighlightId(id);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setHighlightId(null), 1500);
      }, 60);
      return true;
    },
    [feed],
  );

  const [jumpMiss, setJumpMiss] = useState(false);
  const onJump = useCallback(
    (id: string) => {
      void jumpTo(id).then((found) => setJumpMiss(!found));
    },
    [jumpTo],
  );

  if (searchOpen) {
    return (
      <ChatSearch
        planName={planName}
        onPick={(id) => {
          onCloseSearch();
          onJump(id);
        }}
      />
    );
  }

  if (feed.isPending) {
    return (
      <View style={{ padding: spacing.screen, gap: spacing.md }}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }
  if (feed.isError && !feed.data) {
    const err = toApiError(feed.error);
    if (err.status === 403) return <>{forbidden(err.message)}</>;
    return <ErrorState onAction={() => void feed.refetch()} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon="chatbubbles-outline"
        title="No messages yet"
        message="Research updates for this plan appear here."
      />
    );
  }

  return (
    <View style={styles.flex}>
      {jumpMiss ? (
        <Pressable
          onPress={() => setJumpMiss(false)}
          accessibilityRole="button"
          style={{ backgroundColor: colors.accentTint, padding: spacing.sm }}
        >
          <Text variant="small" align="center">
            The original message is too far back to show. Tap to dismiss.
          </Text>
        </Pressable>
      ) : null}
      <FlatList
        ref={listRef}
        inverted
        data={items}
        keyExtractor={(m) => m._id}
        contentContainerStyle={{ padding: spacing.screen, gap: spacing.sm }}
        refreshing={pulling}
        onRefresh={() => void onPullRefresh()}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(
            () => listRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.5 }),
            120,
          );
        }}
        ListFooterComponent={
          feed.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
          ) : !feed.hasNextPage ? (
            <Text variant="small" color="muted" align="center" style={{ marginVertical: spacing.md }}>
              This is the beginning of the chat.
            </Text>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const older = items[index + 1];
          const showDay = older ? dayKey(older.createdAt) !== dayKey(item.createdAt) : !feed.hasNextPage;
          return (
            <View>
              {showDay ? <DaySeparator date={item.createdAt} /> : null}
              <ChatBubble
                message={item}
                highlighted={highlightId === item._id}
                onJump={onJump}
                onPress={onMessagePress}
              />
            </View>
          );
        }}
      />
    </View>
  );
}

const ChatBubble = memo(function ChatBubble({
  message,
  highlighted,
  onJump,
  onPress,
}: {
  message: ChatMessage;
  highlighted: boolean;
  onJump: (id: string) => void;
  onPress?: (message: ChatMessage) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const reply = message.replyTo;
  return (
    <Pressable
      disabled={!onPress || message.isDeleted}
      onPress={() => onPress?.(message)}
      accessibilityHint={onPress ? 'Opens reply, edit and delete' : undefined}
      style={[
        styles.bubble,
        {
          backgroundColor: highlighted ? colors.accentTint : colors.surface,
          borderColor: highlighted ? colors.primary : colors.border,
          borderRadius: radius.card,
          borderTopLeftRadius: radius.sm / 2,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      {reply ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`In reply to: ${reply.content}. Jump to it.`}
          onPress={() => onJump(reply._id)}
          hitSlop={4}
          style={{
            borderLeftWidth: 3,
            borderLeftColor: colors.primary,
            backgroundColor: colors.accentTint,
            borderRadius: radius.sm,
            paddingVertical: spacing.xxs,
            paddingHorizontal: spacing.sm,
          }}
        >
          <Text variant="small" color={reply.isDeleted ? 'muted' : 'ink'} numberOfLines={2}>
            {reply.content}
          </Text>
        </Pressable>
      ) : null}
      <Text color={message.isDeleted ? 'muted' : 'ink'} selectable={!message.isDeleted}>
        {message.isDeleted ? 'This message was deleted.' : message.content}
      </Text>
      <Text variant="small" color="muted" align="right">
        {message.isEdited && !message.isDeleted ? 'edited · ' : ''}
        {formatTime(message.createdAt)}
      </Text>
    </Pressable>
  );
});

function ChatSearch({ planName, onPick }: { planName: string; onPick: (id: string) => void }) {
  const { colors, spacing } = useTheme();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const results = useQuery({
    queryKey: queryKeys.chatSearch(planName, query),
    queryFn: () => chatApi.list(planName, { search: query, limit: SEARCH_LIMIT }),
    enabled: query.length >= 2,
    select: (page) => [...page].reverse(),
  });

  return (
    <View style={[styles.flex, { padding: spacing.screen, gap: spacing.sm }]}>
      <TextInput
        value={text}
        autoFocus
        onChangeText={(t) => {
          setText(t);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setQuery(t.trim()), 400);
        }}
        placeholder="Search messages"
        leftIcon="search"
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search messages"
      />
      {query.length < 2 ? (
        <Text color="muted">Type at least 2 letters.</Text>
      ) : results.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : results.isError ? (
        <ErrorState onAction={() => void results.refetch()} />
      ) : results.data.length === 0 ? (
        <Text color="muted">No messages match “{query}”.</Text>
      ) : (
        <FlatList
          data={results.data}
          keyExtractor={(m) => m._id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => (
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
          )}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onPick(item._id)}
              style={({ pressed }) => [
                styles.resultRow,
                { paddingVertical: spacing.sm, gap: spacing.sm, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Icon name="chatbubble-outline" size={18} color="muted" />
              <View style={[styles.flex, { gap: 2 }]}>
                <Text numberOfLines={2}>{item.isDeleted ? 'This message was deleted.' : item.content}</Text>
                <Text variant="small" color="muted">
                  {formatDayLabel(item.createdAt)}, {formatTime(item.createdAt)}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bubble: { borderWidth: 1, maxWidth: '92%', alignSelf: 'flex-start' },
  resultRow: { flexDirection: 'row', alignItems: 'center' },
});
