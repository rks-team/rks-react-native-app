import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { queryKeys, quizApi, videoQuizApi } from '@/api/endpoints';
import { socketService } from '@/services/socket';
import { useSessionStore } from '@/store/sessionStore';

/**
 * T2.4.2: live-quiz visibility. Fails closed: hidden while loading and on any error.
 * Updates live from `quiz_settings_updated`.
 */
export function useLiveQuizEnabled(): boolean {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: queryKeys.quizSettings, queryFn: quizApi.settings });

  useEffect(() => {
    const leave = socketService.join('join_quiz_settings');
    const off = socketService.on<{ quizEnabled: boolean }>('quiz_settings_updated', (p) => {
      qc.setQueryData(queryKeys.quizSettings, (old: typeof data) =>
        old
          ? { ...old, quizEnabled: !!p.quizEnabled }
          : { success: true, quizEnabled: !!p.quizEnabled, questionDurationSeconds: 0 },
      );
    });
    return () => {
      off();
      leave();
    };
  }, [qc]);

  return data?.quizEnabled === true;
}

/**
 * T2.4.3: weekly video quiz visibility (depends on the signed-in user: winner-only mode).
 * The socket event has no `isWinner`, so it triggers a refetch instead of a local update.
 */
export function useWeeklyQuizVisible(): boolean {
  const qc = useQueryClient();
  const token = useSessionStore((s) => s.token);
  const { data } = useQuery({
    queryKey: [...queryKeys.videoQuizVisibility, token ? 'user' : 'guest'],
    queryFn: videoQuizApi.visibility,
  });

  useEffect(() => {
    const leave = socketService.join('join_video_quiz_settings');
    const off = socketService.on('video_quiz_visibility_updated', () => {
      void qc.invalidateQueries({ queryKey: queryKeys.videoQuizVisibility });
    });
    return () => {
      off();
      leave();
    };
  }, [qc]);

  return data?.visible === true;
}
