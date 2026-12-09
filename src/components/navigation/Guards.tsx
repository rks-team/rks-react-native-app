import { type Href, Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useSessionStore } from '@/store/sessionStore';

/** T2.3.2: admin-only screens. Non-admins are sent home. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const role = useSessionStore((s) => s.user?.role);
  if (role !== 'admin') return <Redirect href="/" />;
  return <>{children}</>;
}

/** User-area screens an admin should not land on (e.g. user Home) → admin home. */
export function NotForAdmin({ children }: { children: ReactNode }) {
  const role = useSessionStore((s) => s.user?.role);
  if (role === 'admin') return <Redirect href={'/admin' as Href} />;
  return <>{children}</>;
}
