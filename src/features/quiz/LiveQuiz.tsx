import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { queryKeys, quizApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { LiveQuestion, LiveQuizActive } from '@/api/types';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Icon,
  Label,
  SegmentedControl,
  SkeletonCard,
  Text,
  toast,
} from '@/components/ui';
import { formatDayLabel, formatTime } from '@/lib/format';
import { socketService } from '@/services/socket';
import { useLiveQuizEnabled } from '@/store/featureVisibility';
import { useRequireAuth, useResumePendingAction } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/** Live state: the server response plus when the countdown ends on this device. */
type LiveState = LiveQuizActive & { endsAt: number };

const ACK_TIMEOUT_MS = 3000;

async function fetchLive(): Promise<LiveState> {
  const r = await quizApi.active();
  return { ...r, endsAt: Date.now() + (r.remainingSeconds ?? 0) * 1000 };
}

type Answer = {
  questionId: string;
  selected: number;
  status: 'submitting' | 'recorded' | 'error';
  message?: string;
};

/** T3.7.1 / T3.7.2 Live Quiz (flows §10.1). */
export function LiveQuiz() {
  const { spacing } = useTheme();
  const [tab, setTab] = useState<'live' | 'history'>('live');
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  return (
    <View style={{ flex: 1, gap: spacing.md }}>
      <View style={{ paddingHorizontal: spacing.screen }}>
        <SegmentedControl
          fullWidth
          value={tab}
          onChange={setTab}
          options={[
            { value: 'live', label: 'Live' },
            { value: 'history', label: 'History' },
          ]}
        />
      </View>
      {tab === 'live' ? <LiveTab /> : signedIn ? <HistoryTab /> : <SignInForHistory />}
    </View>
  );
}

function useClosedNotice() {
  // flows §10: the admin turns the quiz off while someone is in it.
  const enabled = useLiveQuizEnabled();
  const wasEnabled = useRef(false);
  useEffect(() => {
    if (enabled) wasEnabled.current = true;
    else if (wasEnabled.current) {
      wasEnabled.current = false;
      toast.info('This quiz has been closed.');
      router.replace('/' as Href);
    }
  }, [enabled]);
}

function LiveTab() {
  const { spacing } = useTheme();
  const qc = useQueryClient();
  useClosedNotice();
  useResumePendingAction('playLiveQuiz', () => undefined);

  const live = useQuery({ queryKey: queryKeys.liveQuizActive, queryFn: fetchLive, retry: false });
  const { refetch } = live;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  // Socket: quiz room, new questions, answer acks. Re-joined on reconnect by the socket service.
  const [answer, setAnswer] = useState<Answer | null>(null);
  const ackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const leave = socketService.join('join_quiz');
    const offQ = socketService.on<{ question: LiveQuestion }>('new_question_active', (p) => {
      qc.setQueryData<LiveState>(queryKeys.liveQuizActive, {
        success: true,
        active: true,
        question: p.question,
        userHasAnswered: false,
        userAnswer: null,
        endsAt: Date.now() + p.question.durationSeconds * 1000,
      });
    });
    const offOk = socketService.on<{ selectedOptionIndex: number; timeTakenSeconds: number }>(
      'answer_confirmed',
      (p) => {
        if (ackTimer.current) clearTimeout(ackTimer.current);
        setAnswer((a) =>
          a
            ? { ...a, status: 'recorded', message: `Answer recorded in ${p.timeTakenSeconds.toFixed(1)}s.` }
            : a,
        );
      },
    );
    const offErr = socketService.on<{ message: string }>('answer_error', (p) => {
      if (ackTimer.current) clearTimeout(ackTimer.current);
      setAnswer((a) => (a ? { ...a, status: 'error', message: p.message.replace(/!+/g, '.') } : a));
    });
    const offConnect = socketService.on('connect', () => void refetch());
    return () => {
      leave();
      offQ();
      offOk();
      offErr();
      offConnect();
      if (ackTimer.current) clearTimeout(ackTimer.current);
    };
  }, [qc, refetch]);

  // Countdown tick.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const requireAuth = useRequireAuth();

  function submit(question: LiveQuestion, index: number) {
    if (!requireAuth({ type: 'playLiveQuiz' })) return;
    setAnswer({ questionId: question.id, selected: index, status: 'submitting' });
    const viaRest = async () => {
      try {
        const r = await quizApi.submit({ questionId: question.id, selectedOptionIndex: index });
        setAnswer({
          questionId: question.id,
          selected: index,
          status: 'recorded',
          message: `Answer recorded in ${r.answer.timeTakenSeconds.toFixed(1)}s.`,
        });
      } catch (e) {
        setAnswer({
          questionId: question.id,
          selected: index,
          status: 'error',
          message: toApiError(e).message,
        });
      }
    };
    if (!socketService.connected) {
      void viaRest();
      return;
    }
    socketService.emit('submit_answer', { questionId: question.id, selectedOptionIndex: index });
    if (ackTimer.current) clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => void viaRest(), ACK_TIMEOUT_MS);
  }

  if (live.isPending) {
    return (
      <View style={{ paddingHorizontal: spacing.screen }}>
        <SkeletonCard />
      </View>
    );
  }
  if (live.isError) {
    const err = toApiError(live.error);
    return err.code === 'LIVE_QUIZ_DISABLED' || err.status === 403 ? (
      <EmptyState
        icon="pause-circle-outline"
        title="This quiz has been closed."
        message="Please check back later."
      />
    ) : (
      <ErrorState onAction={() => void live.refetch()} />
    );
  }

  const data = live.data;
  const q = data.active ? data.question : null;
  if (!q) {
    return (
      <View style={{ paddingHorizontal: spacing.screen }}>
        <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
          <Icon name="radio-outline" size={40} color="primary" />
          <Heading variant="section" align="center">
            Waiting for the next question
          </Heading>
          <Text color="muted" align="center">
            Stay on this screen. The question appears here the moment it goes live.
          </Text>
        </Card>
      </View>
    );
  }

  const remaining = Math.max(0, Math.ceil((data.endsAt - now) / 1000));
  const timeUp = remaining === 0;
  // An answer from the server (already answered earlier) or from this session.
  const mine =
    answer && answer.questionId === q.id
      ? answer
      : data.userHasAnswered && data.userAnswer
        ? { questionId: q.id, selected: data.userAnswer.selectedOptionIndex, status: 'recorded' as const }
        : null;
  const locked = timeUp || (!!mine && mine.status !== 'error');

  return (
    <Animated.View
      key={q.id}
      entering={FadeIn.duration(250)}
      style={{ paddingHorizontal: spacing.screen, gap: spacing.md }}
    >
      <Card style={{ gap: spacing.md }}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Badge label="Live" tone="error" />
          <View style={styles.flex} />
          <Countdown seconds={remaining} />
        </View>
        <Heading variant="section">{q.questionText}</Heading>
        <View style={{ gap: spacing.sm }}>
          {q.options.map((opt, i) => (
            <Option
              key={`${q.id}-${i}`}
              label={opt}
              index={i}
              selected={mine?.selected === i}
              disabled={locked || mine?.status === 'submitting'}
              onPress={() => submit(q, i)}
            />
          ))}
        </View>
        {mine?.status === 'submitting' ? (
          <Text color="muted">Submitting…</Text>
        ) : mine?.status === 'recorded' ? (
          <Text color="successText">
            {'message' in mine && mine.message ? mine.message : 'Answer recorded.'}
          </Text>
        ) : mine?.status === 'error' ? (
          <Text color="error">{mine.message}</Text>
        ) : null}
        {timeUp ? <Text color="muted">Time’s up. Results appear in History.</Text> : null}
      </Card>
    </Animated.View>
  );
}

function Countdown({ seconds }: { seconds: number }) {
  const { colors, radius, spacing } = useTheme();
  const low = seconds <= 5;
  return (
    <View
      accessibilityLabel={`${seconds} seconds left`}
      style={{
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: low ? colors.error : colors.primary,
        minWidth: 52,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        alignItems: 'center',
      }}
    >
      <Text variant="number" color={low ? 'error' : 'ink'}>
        {seconds}s
      </Text>
    </View>
  );
}

function Option({
  label,
  index,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  index: number;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`Option ${String.fromCharCode(65 + index)}: ${label}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        {
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.button,
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.accentTint : pressed ? colors.background : colors.surface,
          opacity: disabled && !selected ? 0.6 : 1,
        },
      ]}
    >
      <Text variant="label" color={selected ? 'primary' : 'muted'}>
        {String.fromCharCode(65 + index)}
      </Text>
      <Text style={styles.flex}>{label}</Text>
      {selected ? <Icon name="checkmark-circle" size={20} color="primary" /> : null}
    </Pressable>
  );
}

function SignInForHistory() {
  return (
    <EmptyState
      icon="time-outline"
      title="Sign in to see your history"
      actionLabel="Sign In"
      onAction={() => router.push('/sign-in' as Href)}
    />
  );
}

function HistoryTab() {
  const { colors, spacing } = useTheme();
  const history = useQuery({ queryKey: queryKeys.liveQuizHistory, queryFn: quizApi.history });
  if (history.isPending) {
    return (
      <View style={{ paddingHorizontal: spacing.screen }}>
        <SkeletonCard />
      </View>
    );
  }
  if (history.isError) return <ErrorState onAction={() => void history.refetch()} />;
  if (history.data.length === 0) {
    return (
      <EmptyState icon="time-outline" title="No questions yet" message="Answered questions appear here." />
    );
  }
  return (
    <Animated.ScrollView
      contentContainerStyle={{
        paddingHorizontal: spacing.screen,
        gap: spacing.sm,
        paddingBottom: spacing.xxl,
      }}
    >
      {history.data.map((h) => {
        const a = h.userAnswer;
        return (
          <Card key={h.id} style={{ gap: spacing.xs }}>
            <View style={[styles.row, { gap: spacing.sm }]}>
              <Label style={styles.flex}>
                {formatDayLabel(h.createdAt)}, {formatTime(h.createdAt)}
              </Label>
              {a ? (
                <Badge
                  label={a.isCorrect ? 'Correct' : 'Incorrect'}
                  tone={a.isCorrect ? 'success' : 'error'}
                />
              ) : (
                <Badge label="Not answered" />
              )}
            </View>
            <Text variant="bodyMedium">{h.questionText}</Text>
            {a ? (
              <Text variant="small" color="muted">
                Your answer: {h.options[a.selectedOptionIndex] ?? '—'} · {a.timeTakenSeconds.toFixed(1)}s
              </Text>
            ) : null}
            <Text variant="small" style={{ color: colors.successText }}>
              Correct answer: {h.options[h.correctOptionIndex]}
            </Text>
          </Card>
        );
      })}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  option: { flexDirection: 'row', alignItems: 'center' },
});
