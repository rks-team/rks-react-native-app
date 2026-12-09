import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSessionStore } from '@/store/sessionStore';

/**
 * T2.2.3: refetch the user when the app returns to the foreground (role, e-sign, membership
 * changes). Screen queries and quiz visibility refetch through TanStack Query's focusManager.
 */
export function useRefreshUserOnResume() {
  useEffect(() => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if ((last === 'inactive' || last === 'background') && next === 'active') {
        void useSessionStore.getState().refreshUser();
      }
      last = next;
    });
    return () => sub.remove();
  }, []);
}
