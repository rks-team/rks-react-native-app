import type { InfiniteData } from '@tanstack/react-query';

import { queryKeys } from '@/api/endpoints';
import { queryClient } from '@/api/queryClient';
import type { AdminUser, DailyCall } from '@/api/types';

/** A call already loaded in the admin feed (edit / reply forms open from there). */
export function cachedAdminCall(id: string): DailyCall | undefined {
  const data = queryClient.getQueryData<InfiniteData<DailyCall[]>>(queryKeys.adminCalls);
  for (const page of data?.pages ?? []) {
    const hit = page.find((c) => (c.id ?? c._id) === id);
    if (hit) return hit;
  }
  return undefined;
}

/** After an admin change to calls: feed, user feed, stats. */
export function invalidateAdminCalls() {
  void queryClient.invalidateQueries({ queryKey: queryKeys.adminCalls });
  void queryClient.invalidateQueries({ queryKey: queryKeys.callsFeed });
  void queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
}

/* User detail opens from the User Status list with the row it was tapped on (read-only, no extra API). */
const users = new Map<string, AdminUser>();
export function rememberUser(u: AdminUser) {
  users.set(u._id, u);
}
export function rememberedUser(id: string) {
  return users.get(id);
}
