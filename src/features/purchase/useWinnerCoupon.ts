import { useQuery } from '@tanstack/react-query';

import { queryKeys, videoQuizApi } from '@/api/endpoints';
import type { VideoQuizWinner } from '@/api/types';
import { useSessionStore } from '@/store/sessionStore';

/**
 * The signed-in user's unused quiz-winner coupon for this kind of purchase, if any (flows §7.3:
 * "Use your quiz reward" chip). The server still decides whether it applies (/payment/quote).
 */
export function useWinnerCoupon(kind: 'call' | 'membership'): VideoQuizWinner | null {
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const q = useQuery({
    queryKey: queryKeys.videoQuizActive,
    queryFn: videoQuizApi.active,
    enabled: signedIn,
    staleTime: 60_000,
    select: (data): VideoQuizWinner | null => {
      const w = data.quiz?.winner;
      if (!w || !w.isWinner) return null;
      if (w.isRedeemed || new Date(w.expiresAt).getTime() < Date.now()) return null;
      const wanted = kind === 'call' ? 'calls' : 'membership';
      return w.applicableFor === 'both' || w.applicableFor === wanted ? w : null;
    },
  });
  return q.data ?? null;
}
