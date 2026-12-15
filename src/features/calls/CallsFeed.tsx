import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router, useNavigation } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { adminApi, callsApi, queryKeys } from '@/api/endpoints';
import type { DailyCall } from '@/api/types';
import { EmptyState, ErrorState, Icon, IconButton, SkeletonCard, Text, TextInput } from '@/components/ui';
import { formatDayLabel, formatTime, IST } from '@/lib/format';
import { useTheme } from '@/theme';

import { useLiveUpdates } from '@/features/realtime/useLiveUpdates';

import { CallBubble, DaySeparator } from './CallBubble';
import { callId } from './callUtils';
import { formatInTimeZone } from 'date-fns-tz';

const PAGE_SIZE = 20;
const SEARCH_LIMIT = 50;
/** How many older pages a jump may load before falling back to Call Details. */
const MAX_JUMP_PAGES = 10;

function dayKey(iso: string) {
  return formatInTimeZone(new Date(iso), IST, 'yyyy-MM-dd');
}

/** Newest first, no duplicates (pages can overlap when items are posted while paging). */
function flatten(pages: DailyCall[][] | undefined): DailyCall[] {
  const seen = new Set<string>();
  const out: DailyCall[] = [];
  for (const page of pages ?? []) {
    for (const item of page) {
      const id = callId(item);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(item);
    }
  }
  return out.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

/**
 * T3.3.1 Calls feed (flows §6.1, §6.3): reads like a channel, oldest at the top and newest at the
 * bottom (an inverted list over newest-first data). Scrolling up loads older pages (`beforeId`).
 * Search finds a call and jumps to it in the feed; reply quotes jump to their parent.
 */
export function CallsFeed({
  admin = false,
  onAdminAction,
  headerExtra,
  Footer,
}: {
  /** Admin feed (T4.3): admin endpoint, stats on each call, tap opens `onAdminAction`. */
  admin?: boolean;
  onAdminAction?: (call: DailyCall) => void;
  headerExtra?: React.ReactNode;
  /** Drawn under the feed (not while searching), e.g. the admin message composer. */
  Footer?: React.ComponentType<{ scrollToLatest: () => void }>;
} = {}) {
  const { colors, radius, spacing } = useTheme();
  const navigation = useNavigation();
  const listRef = useRef<FlatList<DailyCall>>(null);
  const listFn = admin ? adminApi.calls : callsApi.list;

  const feed = useInfiniteQuery({
    queryKey: admin ? queryKeys.adminCalls : queryKeys.callsFeed,
    queryFn: ({ pageParam }) => listFn({ limit: PAGE_SIZE, beforeId: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < PAGE_SIZE ? undefined : callId(last[last.length - 1]!)),
  });
  const items = useMemo(() => flatten(feed.data?.pages), [feed.data]);

  // Realtime: a call was posted / edited / deleted → refetch the feed (and that call's details).
  const queryClient = useQueryClient();
  useLiveUpdates<{ id: string; action: string }>({
    room: { join: 'join_daily_calls', leave: 'leave_daily_calls' },
    event: 'daily_call_changed',
    onChange: (p) => {
      void feed.refetch();
      if (p?.id) void queryClient.invalidateQueries({ queryKey: queryKeys.call(p.id) });
    },
  });
  const [pulling, setPulling] = useState(false);
  const onPullRefresh = async () => {
    setPulling(true);
    await feed.refetch();
    setPulling(false);
  };

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Scroll state: "Jump to latest" and "New calls" (flows §6.1).
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const [seenNewestId, setSeenNewestId] = useState<string | null>(null);
  const newestId = items[0] ? callId(items[0]) : null;
  const hasUnseenNew = awayFromLatest && !!seenNewestId && newestId !== seenNewestId;

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Inverted list: offset 0 = the latest item at the bottom.
      const away = e.nativeEvent.contentOffset.y > 400;
      setAwayFromLatest((prev) => (prev === away ? prev : away));
      if (!away) setSeenNewestId(newestId);
    },
    [newestId],
  );

  const scrollToLatest = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    setSeenNewestId(newestId);
  };

  // Highlight after a jump.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );

  const jumpTo = useCallback(
    async (targetId: string) => {
      let list = itemsRef.current;
      let index = list.findIndex((c) => callId(c) === targetId);
      let pages = 0;
      while (index < 0 && pages < MAX_JUMP_PAGES) {
        const result = await feed.fetchNextPage();
        list = flatten(result.data?.pages);
        index = list.findIndex((c) => callId(c) === targetId);
        pages += 1;
        if (!result.hasNextPage) break;
      }
      if (index < 0) {
        // Too far back (or removed): open it on its own instead.
        if (!admin) router.push(`/calls/${targetId}` as Href);
        return;
      }
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        setHighlightId(targetId);
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setHighlightId(null), 1500);
      }, 60);
    },
    [feed, admin],
  );

  const openCall = useCallback(
    (id: string) => {
      if (!admin) {
        router.push(`/calls/${id}` as Href);
        return;
      }
      const call = itemsRef.current.find((c) => callId(c) === id);
      if (call) onAdminAction?.(call);
    },
    [admin, onAdminAction],
  );
  const unlockCall = useCallback((id: string) => router.push(`/calls/${id}?unlock=1` as Href), []);

  // Search (flows §6.1): header icon toggles a search bar over the feed.
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerRow}>
          <IconButton
            icon={searchOpen ? 'close' : 'search'}
            accessibilityLabel={searchOpen ? 'Close search' : 'Search calls'}
            size={40}
            onPress={() => setSearchOpen((v) => !v)}
          />
          {headerExtra}
        </View>
      ),
    });
  }, [navigation, searchOpen, headerExtra]);

  const body = renderBody();
  if (!Footer) return body;
  return (
    <View style={styles.flex}>
      <View style={styles.flex}>{body}</View>
      {searchOpen ? null : <Footer scrollToLatest={scrollToLatest} />}
    </View>
  );

  function renderBody() {
    if (searchOpen) {
      return (
        <CallSearch
          admin={admin}
          onPick={(id) => {
            setSearchOpen(false);
            void jumpTo(id);
          }}
        />
      );
    }

    if (feed.isPending) {
      return (
        <View style={{ padding: spacing.screen, gap: spacing.md }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      );
    }
    if (feed.isError && !feed.data) {
      return <ErrorState onAction={() => void feed.refetch()} />;
    }
    if (items.length === 0) {
      return (
        <EmptyState
          icon="pulse-outline"
          title="No calls yet"
          message={
            admin ? 'Calls you post appear here.' : 'New calls appear here as soon as they are posted.'
          }
          actionLabel="Refresh"
          onAction={() => void feed.refetch()}
        />
      );
    }

    return (
      <View style={styles.flex}>
        <FlatList
          ref={listRef}
          inverted
          data={items}
          keyExtractor={callId}
          contentContainerStyle={{ padding: spacing.screen, gap: spacing.sm }}
          refreshing={pulling}
          onRefresh={() => void onPullRefresh()}
          onScroll={onScroll}
          scrollEventThrottle={64}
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
          // Inverted: the footer is drawn at the top (oldest end).
          ListFooterComponent={
            feed.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
            ) : !feed.hasNextPage ? (
              <Text variant="small" color="muted" align="center" style={{ marginVertical: spacing.md }}>
                This is the beginning of the calls.
              </Text>
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const older = items[index + 1];
            const showDay = older
              ? dayKey(older.publishedAt) !== dayKey(item.publishedAt)
              : !feed.hasNextPage;
            return (
              <View>
                {showDay ? <DaySeparator date={item.publishedAt} /> : null}
                <CallBubble
                  call={item}
                  highlighted={highlightId === callId(item)}
                  onOpen={openCall}
                  onUnlock={unlockCall}
                  onJump={(id) => void jumpTo(id)}
                />
              </View>
            );
          }}
        />

        {awayFromLatest ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hasUnseenNew ? 'New calls. Jump to latest.' : 'Jump to latest'}
            onPress={scrollToLatest}
            style={[
              styles.fab,
              {
                right: spacing.screen,
                bottom: spacing.lg,
                backgroundColor: colors.buttonPrimaryBg,
                borderRadius: radius.pill,
                paddingHorizontal: hasUnseenNew ? spacing.md : 0,
                width: hasUnseenNew ? undefined : 44,
                gap: spacing.xs,
              },
            ]}
          >
            {hasUnseenNew ? (
              <Text variant="button" style={{ color: colors.buttonPrimaryText }}>
                New calls
              </Text>
            ) : null}
            <Icon name="arrow-down" size={20} rawColor={colors.buttonPrimaryText} />
          </Pressable>
        ) : null}
      </View>
    );
  }
}

/** Search mode: debounced 400 ms, up to 50 results; tap jumps to the call in the feed. */
function CallSearch({ onPick, admin }: { onPick: (id: string) => void; admin: boolean }) {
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
    queryKey: admin ? queryKeys.adminCallsSearch(query) : queryKeys.callsSearch(query),
    queryFn: () => (admin ? adminApi.calls : callsApi.list)({ search: query, limit: SEARCH_LIMIT }),
    enabled: query.length >= 2,
  });

  return (
    <View style={[styles.flex, { paddingHorizontal: spacing.screen, gap: spacing.sm }]}>
      <TextInput
        value={text}
        autoFocus
        onChangeText={(t) => {
          setText(t);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setQuery(t.trim()), 400);
        }}
        placeholder="Search by name or scrip"
        leftIcon="search"
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search calls"
      />
      {query.length < 2 ? (
        <Text color="muted">Type at least 2 letters.</Text>
      ) : results.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : results.isError ? (
        <ErrorState onAction={() => void results.refetch()} />
      ) : results.data.length === 0 ? (
        <Text color="muted">No calls match “{query}”.</Text>
      ) : (
        <FlatList
          data={results.data}
          keyExtractor={callId}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => (
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
          )}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onPick(callId(item))}
              style={({ pressed }) => [
                styles.resultRow,
                { paddingVertical: spacing.sm, gap: spacing.sm, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Icon
                name={
                  item.type === 'MESSAGE'
                    ? 'chatbubble-outline'
                    : item.isUnlocked
                      ? 'pulse-outline'
                      : 'lock-closed-outline'
                }
                size={18}
                color="muted"
              />
              <View style={[styles.flex, { gap: 2 }]}>
                <Text numberOfLines={1}>{item.title}</Text>
                <Text variant="small" color="muted">
                  {formatDayLabel(item.publishedAt)}, {formatTime(item.publishedAt)}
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
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  fab: {
    position: 'absolute',
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultRow: { flexDirection: 'row', alignItems: 'center' },
});
