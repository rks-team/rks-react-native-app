import type { Provider } from '@/api/types';

/** Apple "Hide My Email" addresses (T8.3): unique per user, forward to the real inbox. */
export function isAppleRelayEmail(email: string | null | undefined): boolean {
  return !!email && /@privaterelay\.appleid\.com$/i.test(email.trim());
}

/**
 * The email to show the user themselves, or null when it's an Apple relay address (decided 2026-12-18:
 * Apple users who hid their email see no email at all). Admin screens show the stored value.
 */
export function visibleEmail(user: { provider?: Provider; email?: string | null } | null | undefined) {
  if (!user?.email) return null;
  if (user.provider === 'apple' && isAppleRelayEmail(user.email)) return null;
  return user.email;
}
