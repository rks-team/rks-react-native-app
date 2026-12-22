import { AppState, type AppStateStatus } from 'react-native';
import { io, type Socket } from 'socket.io-client';

import { env } from '@/config/env';
import { logger } from '@/lib/logger';
import { useSessionStore } from '@/store/sessionStore';

/**
 * T2.4.1: the one shared Socket.IO connection (guide §11, api-contract §13).
 * - Connected only while the app is in the foreground.
 * - Authenticates with the session token in the handshake; reconnects when the token changes.
 * - Rooms are re-joined after every (re)connect.
 */
let socket: Socket | null = null;
let currentToken: string | null = null;
/**
 * Joined rooms: key → join event + payload, re-sent after every (re)connect. `count` = screens using
 * the room (e.g. Home and Calls both use daily_calls); the leave event is sent when the last one leaves.
 */
const rooms = new Map<string, { event: string; payload?: unknown; count: number }>();
const listeners = new Map<string, Set<(payload: unknown) => void>>();

function create(token: string | null) {
  currentToken = token;
  const s = io(env.socketUrl, {
    transports: ['websocket', 'polling'],
    auth: token ? { token } : {},
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 15_000,
    autoConnect: false,
  });
  s.on('connect', () => {
    logger.debug('socket', `connected${token ? ' (user)' : ' (guest)'}`);
    rooms.forEach((r) => s.emit(r.event, r.payload));
  });
  s.on('disconnect', (reason) => logger.debug('socket', `disconnected: ${reason}`));
  s.on('connect_error', (e) => logger.debug('socket', `connect error: ${e.message}`));
  for (const [event, set] of listeners) set.forEach((fn) => s.on(event, fn));
  return s;
}

function ensure(): Socket {
  const token = useSessionStore.getState().token;
  if (!socket || token !== currentToken) {
    socket?.removeAllListeners();
    socket?.disconnect();
    socket = create(token);
  }
  return socket;
}

function connect() {
  const s = ensure();
  if (!s.connected) s.connect();
}

function disconnect() {
  socket?.disconnect();
}

export const socketService = {
  /**
   * Join a room now and after every reconnect (e.g. 'join_quiz_settings', or
   * 'join_plan_chat' with { planName }). Returns leave(); `leaveEvent` is sent to the server then.
   */
  join(joinEvent: string, payload?: unknown, leaveEvent?: string) {
    const key = `${joinEvent}:${JSON.stringify(payload ?? null)}`;
    const existing = rooms.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      rooms.set(key, { event: joinEvent, payload, count: 1 });
      if (socket?.connected) socket.emit(joinEvent, payload);
    }
    let left = false;
    return () => {
      if (left) return;
      left = true;
      const room = rooms.get(key);
      if (!room) return;
      room.count -= 1;
      if (room.count > 0) return;
      rooms.delete(key);
      if (leaveEvent && socket?.connected) socket.emit(leaveEvent, payload);
    };
  },
  /** Subscribe to a server event. Survives reconnects and token changes. Returns unsubscribe. */
  on<T>(event: string, handler: (payload: T) => void) {
    const fn = handler as (payload: unknown) => void;
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(fn);
    socket?.on(event, fn);
    return () => {
      listeners.get(event)?.delete(fn);
      socket?.off(event, fn);
    };
  },
  emit(event: string, payload?: unknown) {
    ensure().emit(event, payload);
  },
  get connected() {
    return !!socket?.connected;
  },
};

let started = false;

/** Start once at app launch: follow AppState and the session token. */
export function startSocketService() {
  if (started) return;
  started = true;
  if (AppState.currentState === 'active') connect();
  AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') connect();
    else if (state === 'background') disconnect();
  });
  // Re-authenticate after sign-in / sign-out (an old token would keep the socket as guest or as the old user).
  useSessionStore.subscribe((state, prev) => {
    if (state.token !== prev.token && AppState.currentState === 'active') connect();
  });
}
