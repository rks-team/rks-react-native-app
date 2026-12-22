import { useEffect, useRef } from 'react';

import { logger } from '@/lib/logger';
import { socketService } from '@/services/socket';

/**
 * Keep a screen's data live (calls feed, plan chat):
 * - joins `room` while mounted (re-joined after reconnects) and calls `onChange` on `event`;
 * - also calls `onChange` on every socket (re)connect, which happens when the app returns to
 *   the foreground, to catch up on anything missed while it was away.
 * `accept` filters events (e.g. another plan's chat).
 */
export function useLiveUpdates<T>({
  room,
  event,
  accept,
  onChange,
  enabled = true,
}: {
  room: { join: string; leave: string; payload?: unknown };
  event: string;
  accept?: (payload: T) => boolean;
  onChange: (payload?: T) => void;
  enabled?: boolean;
}) {
  const latest = useRef({ accept, onChange });
  useEffect(() => {
    latest.current = { accept, onChange };
  });

  const payloadKey = JSON.stringify(room.payload ?? null);
  useEffect(() => {
    if (!enabled) return;
    const payload = JSON.parse(payloadKey) as unknown;
    const leave = socketService.join(room.join, payload ?? undefined, room.leave);
    const offEvent = socketService.on<T>(event, (p) => {
      logger.debug('socket', `${event}`, p);
      if (!latest.current.accept || latest.current.accept(p)) latest.current.onChange(p);
    });
    const offConnect = socketService.on('connect', () => latest.current.onChange());
    return () => {
      leave();
      offEvent();
      offConnect();
    };
  }, [enabled, room.join, room.leave, payloadKey, event]);
}
