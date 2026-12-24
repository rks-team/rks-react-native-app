import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { type Href, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { queryKeys, videoQuizApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { VideoQuiz, VideoQuizActive, VideoQuizAttempt, VideoQuizPrize } from '@/api/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Icon,
  InfoRow,
  Label,
  Screen,
  SebiLine,
  Sheet,
  SkeletonCard,
  Text,
  toast,
} from '@/components/ui';
import { openLink } from '@/lib/links';
import { formatDate } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import { useWeeklyQuizVisible } from '@/store/featureVisibility';
import { useRequireAuth, useResumePendingAction } from '@/store/pendingAction';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

import {
  clearWeeklySession,
  loadWeeklySession,
  saveWeeklySession,
  type WeeklySession,
} from './weeklySession';

const APPLIES: Record<VideoQuizPrize['applicableFor'], string> = {
  calls: 'call unlocks',
  membership: 'memberships',
  both: 'calls and memberships',
};

function prizeLine(p: VideoQuizPrize) {
  const cap = p.maxDiscountRupees ? ` (up to ₹${p.maxDiscountRupees} on memberships)` : '';
  return `Top scorer wins ${p.discountPercentage}% off ${APPLIES[p.applicableFor]}${cap}, valid ${p.validityDays} days.`;
}

const isExternalVideo = (url: string) => /youtu\.?be|vimeo\.com/i.test(url);

/** T3.7.3 / T3.7.4 Weekly Video Quiz (flows §10.2). */
export function WeeklyQuiz() {
  const { spacing } = useTheme();
  const visible = useWeeklyQuizVisible();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const q = useQuery({
    queryKey: [...queryKeys.videoQuizActive, signedIn ? 'user' : 'guest'],
    queryFn: videoQuizApi.active,
  });

  // flows §10: hidden while open → closed notice.
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible) wasVisible.current = true;
    else if (wasVisible.current) {
      wasVisible.current = false;
      toast.info('This quiz has been closed.');
      router.replace('/' as Href);
    }
  }, [visible]);

  let body;
  if (q.isPending) body = <SkeletonCard />;
  else if (q.isError) {
    body = (
      <Card padded={false}>
        <ErrorState onAction={() => void q.refetch()} />
      </Card>
    );
  } else body = <WeeklyBody data={q.data} onChanged={() => void q.refetch()} />;

  return (
    <Screen
      edges={['bottom']}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      {body}
      <SebiLine />
    </Screen>
  );
}

function WeeklyBody({ data, onChanged }: { data: VideoQuizActive; onChanged: () => void }) {
  const quiz = data.quiz;
  if (data.hidden || !quiz || (!data.active && !data.isEnded)) {
    return (
      <Card padded={false}>
        <EmptyState
          icon="videocam-outline"
          title="No weekly quiz right now"
          message="New challenges appear here when they're ready."
        />
      </Card>
    );
  }
  if (data.isEnded) return <Results quiz={quiz} attempt={data.attempt ?? null} />;
  if (data.alreadyAttempted && data.attempt) {
    return <Scorecard quiz={quiz} attempt={data.attempt} note="Results are announced when the quiz ends." />;
  }
  return <LiveQuizFlow quiz={quiz} onSubmitted={onChanged} />;
}

/* ───────────── Live, not attempted: intro → video → rules → questions → submit ───────────── */

function LiveQuizFlow({ quiz, onSubmitted }: { quiz: VideoQuiz; onSubmitted: () => void }) {
  const { spacing } = useTheme();
  const user = useUser();
  const qc = useQueryClient();
  const requireAuth = useRequireAuth();
  const rulesRef = useRef<BottomSheetModal>(null);
  const [session, setSession] = useState<WeeklySession | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<VideoQuizAttempt | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  async function submit(s: WeeklySession) {
    setSubmitting(true);
    for (let i = 0; i < 3; i += 1) {
      try {
        const r = await videoQuizApi.submit({ quizId: s.quizId, answers: s.answers });
        await clearWeeklySession();
        setResult(r.attempt);
        setSession(null);
        void qc.invalidateQueries({ queryKey: queryKeys.videoQuizActive });
        setSubmitting(false);
        return;
      } catch (e) {
        const err = toApiError(e);
        if (!(err.isNetwork || (typeof err.status === 'number' && err.status >= 500))) {
          // Already attempted / quiz ended: the server's state wins.
          await clearWeeklySession();
          setSession(null);
          setSubmitting(false);
          toast.info(err.message);
          onSubmitted();
          return;
        }
        await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
      }
    }
    setSubmitting(false);
    toast.error('We could not submit your answers. They are saved; try again when you are online.');
  }

  // Resume after an app kill: submit what was saved (flows §10.2, decided).
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    if (!user) return;
    void loadWeeklySession().then((s) => {
      if (s && s.userId === user._id && s.quizId === quiz._id) void submitRef.current(s);
    });
  }, [user, quiz._id]);

  useResumePendingAction('playWeeklyQuiz', () => rulesRef.current?.present());

  async function start() {
    rulesRef.current?.dismiss();
    if (!user) return;
    const s: WeeklySession = {
      userId: user._id,
      quizId: quiz._id,
      answers: [],
      current: 0,
      questionStartedAt: Date.now(),
    };
    await saveWeeklySession(s);
    setShowVideo(false);
    setSession(s);
  }

  if (result)
    return <Scorecard quiz={quiz} attempt={result} note="Results are announced when the quiz ends." />;
  if (submitting) {
    return (
      <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
        <Icon name="cloud-upload-outline" size={40} color="primary" />
        <Heading variant="section">Submitting your answers…</Heading>
      </Card>
    );
  }
  if (session) {
    return (
      <QuestionRunner
        quiz={quiz}
        session={session}
        onUpdate={(s) => {
          setSession(s);
          void saveWeeklySession(s);
        }}
        onFinish={(s) => void submit(s)}
      />
    );
  }

  const questionCount = quiz.questions.length || quiz.totalQuestions;
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Label>Weekly quiz</Label>
          <Badge label="Live" tone="error" />
        </View>
        <Heading variant="title">{quiz.title}</Heading>
        {quiz.description ? <Text color="muted">{quiz.description}</Text> : null}
      </View>
      {quiz.prize?.enabled ? (
        <Card tone="notice" style={[styles.row, { gap: spacing.sm }]}>
          <Icon name="gift-outline" size={22} color="ink" />
          <Text style={styles.flex}>{prizeLine(quiz.prize)}</Text>
        </Card>
      ) : null}

      {quiz.videoUrl ? (
        showVideo && !isExternalVideo(quiz.videoUrl) ? (
          <QuizVideo url={quiz.videoUrl} />
        ) : (
          <Button
            title="Watch Video"
            icon="play"
            variant="secondary"
            fullWidth
            onPress={() =>
              isExternalVideo(quiz.videoUrl) ? void openLink(quiz.videoUrl) : setShowVideo(true)
            }
          />
        )
      ) : null}
      <Button
        title="Start Quiz"
        arrow
        fullWidth
        onPress={() => {
          if (requireAuth({ type: 'playWeeklyQuiz' })) rulesRef.current?.present();
        }}
      />

      <Sheet ref={rulesRef} title="Before you start">
        <Rule icon="refresh-outline" text="One attempt only." />
        <Rule icon="list-outline" text={`${questionCount} questions, each with its own timer.`} />
        <Rule icon="videocam-off-outline" text="The video is closed once you start." />
        <Rule icon="time-outline" text="Leaving the app does not pause the timer." />
        <Button title="Start Quiz" arrow fullWidth onPress={() => void start()} />
      </Sheet>
      <ContestRules prize={quiz.prize} />
    </View>
  );
}

function Rule({ icon, text }: { icon: Parameters<typeof Icon>[0]['name']; text: string }) {
  const { spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <Icon name={icon} size={20} color="primary" />
      <Text style={styles.flex}>{text}</Text>
    </View>
  );
}

/**
 * iOS only: App Review Guideline 5.3 asks for contest rules in the app, with a statement that Apple
 * is not a sponsor. Keep in step with `endQuiz` in the backend's videoQuiz.controller.js.
 */
function ContestRules({ prize }: { prize: VideoQuizPrize | null }) {
  const { spacing } = useTheme();
  if (Platform.OS !== 'ios') return null;
  const rules = [
    'Free to enter with an RKS account. No purchase is needed. One entry per account.',
    'The highest score wins. If scores are equal, the lowest total time wins, then the earliest entry. The winner needs at least one correct answer.',
    prize?.enabled
      ? 'The prize is a discount code for the winner’s own account. It cannot be exchanged for cash.'
      : 'There is no prize for this quiz.',
    'The winner is shown on this screen when the quiz ends.',
    'This quiz is run by Rajesh Kumar Sodhani. Apple is not a sponsor of this quiz and is not involved in it in any way.',
  ];
  return (
    <Card style={{ gap: spacing.sm }}>
      <Label>Quiz rules</Label>
      {rules.map((rule) => (
        <Text key={rule} variant="small" color="muted">
          {rule}
        </Text>
      ))}
    </Card>
  );
}

function QuizVideo({ url }: { url: string }) {
  const { radius, spacing } = useTheme();
  const src = mediaUrl(url) ?? url;
  const player = useVideoPlayer(src, (p) => {
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  if (status === 'error') {
    return (
      <Card style={{ gap: spacing.sm }}>
        <Text>The video could not be played here.</Text>
        <Button
          title="Open Video"
          variant="secondary"
          icon="open-outline"
          fullWidth
          onPress={() => void openLink(src)}
        />
      </Card>
    );
  }
  return (
    <VideoView
      player={player}
      nativeControls
      fullscreenOptions={{ enable: true }}
      contentFit="contain"
      style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.card, overflow: 'hidden' }}
    />
  );
}

function QuestionRunner({
  quiz,
  session,
  onUpdate,
  onFinish,
}: {
  quiz: VideoQuiz;
  session: WeeklySession;
  onUpdate: (s: WeeklySession) => void;
  onFinish: (s: WeeklySession) => void;
}) {
  const { spacing } = useTheme();
  const question = quiz.questions[session.current];
  const total = quiz.questions.length;
  const timer = question?.timerSeconds ?? 30;
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const elapsed = (now - session.questionStartedAt) / 1000;
  const remaining = Math.max(0, Math.ceil(timer - elapsed));

  // Record the answer and move on (or finish). Each question is answered once.
  const advance = useRef<(choice: number | null) => void>(() => undefined);
  useEffect(() => {
    advance.current = (choice) => {
      if (!question) return;
      const taken = Math.min(timer, (Date.now() - session.questionStartedAt) / 1000);
      const answers = [
        ...session.answers.filter((a) => a.questionIndex !== question.questionIndex),
        {
          questionIndex: question.questionIndex,
          selectedOption: choice,
          timeTakenSeconds: Math.round(taken * 10) / 10,
        },
      ];
      const next: WeeklySession = {
        ...session,
        answers,
        current: session.current + 1,
        questionStartedAt: Date.now(),
      };
      setSelected(null);
      if (next.current >= total) onFinish(next);
      else onUpdate(next);
    };
  });

  // Time's up → unanswered (or the selection made in time), auto-advance.
  useEffect(() => {
    if (remaining === 0) advance.current(selected);
  }, [remaining, selected]);

  if (!question) return null;
  return (
    <Animated.View key={session.current} entering={FadeIn.duration(200)} style={{ gap: spacing.md }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Label style={styles.flex}>
          Question {session.current + 1} of {total}
        </Label>
        <Text
          variant="number"
          color={remaining <= 5 ? 'error' : 'ink'}
          accessibilityLabel={`${remaining} seconds left`}
        >
          {remaining}s
        </Text>
      </View>
      <Card style={{ gap: spacing.md }}>
        <Heading variant="section">{question.questionText}</Heading>
        <View style={{ gap: spacing.sm }}>
          {question.options.map((opt, i) => (
            <OptionRow
              key={i}
              label={opt}
              index={i}
              selected={selected === i}
              onPress={() => setSelected(i)}
            />
          ))}
        </View>
      </Card>
      <Button
        title={session.current + 1 === total ? 'Submit' : 'Next'}
        arrow
        fullWidth
        disabled={selected === null}
        onPress={() => advance.current(selected)}
      />
    </Animated.View>
  );
}

function OptionRow({
  label,
  index,
  selected,
  onPress,
  tone,
}: {
  label: string;
  index: number;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'correct' | 'wrong';
}) {
  const { colors, radius, spacing } = useTheme();
  const border =
    tone === 'correct'
      ? colors.success
      : tone === 'wrong'
        ? colors.error
        : selected
          ? colors.primary
          : colors.border;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.row,
        {
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.button,
          borderWidth: selected || tone ? 2 : 1,
          borderColor: border,
          backgroundColor: selected ? colors.accentTint : colors.surface,
        },
      ]}
    >
      <Text variant="label" color="muted">
        {String.fromCharCode(65 + index)}
      </Text>
      <Text style={styles.flex}>{label}</Text>
      {tone === 'correct' ? <Icon name="checkmark-circle" size={20} color="success" /> : null}
      {tone === 'wrong' ? <Icon name="close-circle" size={20} color="error" /> : null}
    </Pressable>
  );
}

/* ───────────── Scorecard, results, reward ───────────── */

function Scorecard({ quiz, attempt, note }: { quiz: VideoQuiz; attempt: VideoQuizAttempt; note?: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Card style={{ gap: spacing.xs, alignItems: 'center' }}>
        <Label>Your score</Label>
        <Heading variant="title">{`${attempt.totalScore}/${attempt.totalQuestions}`}</Heading>
        <Text color="muted">Total time {attempt.totalTimeTaken.toFixed(1)}s</Text>
        {note ? (
          <Text variant="small" color="muted" align="center">
            {note}
          </Text>
        ) : null}
      </Card>
      <Label>Review</Label>
      {attempt.answers.map((a) => {
        const q = quiz.questions.find((x) => x.questionIndex === a.questionIndex);
        return (
          <Card key={a.questionIndex} style={{ gap: spacing.sm }}>
            <Text variant="bodyMedium">{a.questionText}</Text>
            {q?.options.map((opt, i) => (
              <OptionRow
                key={i}
                label={opt}
                index={i}
                tone={i === a.correctOption ? 'correct' : i === a.selectedOption ? 'wrong' : undefined}
              />
            ))}
            {a.selectedOption === null ? (
              <Text variant="small" color="muted">
                Not answered in time.
              </Text>
            ) : null}
            {q?.explanation ? (
              <Text variant="small" color="muted">
                {q.explanation}
              </Text>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

function Results({ quiz, attempt }: { quiz: VideoQuiz; attempt: VideoQuizAttempt | null }) {
  const { spacing } = useTheme();
  const w = quiz.winner;
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Label>Weekly quiz</Label>
          <Badge label="Ended" />
        </View>
        <Heading variant="title">{quiz.title}</Heading>
      </View>

      {w && w.isWinner ? <RewardCard winner={w} /> : null}
      {w && !w.isWinner && w.name ? (
        <Card style={[styles.row, { gap: spacing.sm }]}>
          <Icon name="trophy-outline" size={22} color="primary" />
          <Text style={styles.flex}>This week’s winner is {w.name}.</Text>
        </Card>
      ) : null}
      {/* The server names no winner when no attempt had a correct answer. */}
      {!w ? (
        <Card style={[styles.row, { gap: spacing.sm }]}>
          <Icon name="trophy-outline" size={22} color="muted" />
          <Text style={styles.flex}>No winner this week. Nobody answered a question correctly.</Text>
        </Card>
      ) : null}

      {quiz.leaderboard?.length ? (
        <Card style={{ gap: spacing.xs }}>
          <Label>Leaderboard</Label>
          {quiz.leaderboard.map((r) => (
            <InfoRow
              key={`${r.rank}-${r.displayName}`}
              label={`${r.rank}. ${r.displayName}`}
              value={`${r.score}`}
            />
          ))}
        </Card>
      ) : null}

      <ContestRules prize={quiz.prize} />

      {attempt ? <Scorecard quiz={quiz} attempt={attempt} /> : null}
    </View>
  );
}

function RewardCard({ winner }: { winner: Extract<VideoQuiz['winner'], { isWinner: true }> }) {
  const { spacing } = useTheme();
  const [openedAt] = useState(() => Date.now());
  const expired = new Date(winner.expiresAt).getTime() < openedAt;
  return (
    <Card tone="notice" style={{ gap: spacing.sm }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Icon name="trophy" size={24} color="ink" />
        <Heading variant="section" style={styles.flex}>
          You won this week
        </Heading>
      </View>
      <Text>
        {winner.discountPercentage}% off {APPLIES[winner.applicableFor]}
        {winner.maxDiscountRupees ? ` (up to ₹${winner.maxDiscountRupees} on memberships)` : ''}.
      </Text>
      <InfoRow label="Code" value={winner.couponCode} />
      <InfoRow
        label={winner.isRedeemed ? 'Status' : expired ? 'Expired' : 'Use by'}
        value={winner.isRedeemed ? 'Used' : formatDate(winner.expiresAt)}
      />
      {!winner.isRedeemed && !expired ? (
        <View style={[styles.row, { gap: spacing.sm }]}>
          {winner.applicableFor !== 'calls' ? (
            <View style={styles.flex}>
              <Button title="Use on Plans" fullWidth onPress={() => router.push('/plans' as Href)} />
            </View>
          ) : null}
          {winner.applicableFor !== 'membership' ? (
            <View style={styles.flex}>
              <Button
                title="Use on Calls"
                variant="secondary"
                fullWidth
                onPress={() => router.push('/calls' as Href)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <Text variant="small" color="muted">
        The reward is offered automatically at checkout.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
