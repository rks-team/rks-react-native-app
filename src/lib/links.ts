import { type Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { env } from '@/config/env';

import { logger } from './logger';

/**
 * T2.3.6: one place that turns links (push `data.url`, popup links, old web paths) into app routes.
 * Old web routes are kept working so links already sent to users still open the right screen.
 */
const OLD_TO_NEW: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/?$/, () => '/'],
  [/^\/dashboard\/?$/, () => '/'],
  [/^\/daily-calls\/?$/, () => '/calls'],
  [/^\/daily-calls\/([\w-]+)\/?$/, (m) => `/calls/${m[1]}`],
  [/^\/calls\/([\w-]+)\/?$/, (m) => `/calls/${m[1]}`],
  [/^\/membership\/?$/, () => '/plans'],
  [/^\/subscribe\/([^/]+)\/?$/, (m) => `/subscribe/${m[1]}`],
  [/^\/mymemberships\/?$/, () => '/memberships'],
  [/^\/membership-chat\/([^/]+)\/?$/, (m) => `/plan-chat/${m[1]}`],
  [/^\/quiz\/?$/, () => '/live-quiz'],
  [/^\/video-quiz\/?$/, () => '/weekly-quiz'],
  [/^\/profile\/?$/, () => '/profile'],
  [/^\/contact\/?$/, () => '/support'],
];

/** The in-app path for a URL or path, or null if it isn't one of ours. */
export function resolveAppPath(url: string): string | null {
  let path = url.trim();
  if (path.startsWith('rks://')) path = '/' + path.slice('rks://'.length).replace(/^\/+/, '');
  else if (/^https?:\/\//i.test(path)) {
    try {
      const u = new URL(path);
      const ours = env.backendOrigin && u.origin === new URL(env.backendOrigin).origin;
      const knownWeb = /(^|\.)rajeshkumarsodhani\.com$/i.test(u.hostname);
      if (!ours && !knownWeb) return null;
      path = u.pathname;
    } catch {
      return null;
    }
  }
  if (!path.startsWith('/')) return null;
  const clean = path.split(/[?#]/)[0] ?? path;
  for (const [pattern, to] of OLD_TO_NEW) {
    const m = clean.match(pattern);
    if (m) return to(m);
  }
  return null;
}

/** Open any link: app route if we know it, otherwise https in the in-app browser. Others are ignored. */
export async function openLink(url: string | null | undefined) {
  if (!url) return;
  const path = resolveAppPath(url);
  if (path) {
    router.push(path as Href);
    return;
  }
  if (/^https:\/\//i.test(url)) {
    await WebBrowser.openBrowserAsync(url);
    return;
  }
  logger.warn('links', `ignored non-https link: ${url}`);
}

/**
 * Email or call our own contact details (`mailto:` / `tel:`). Separate from openLink, which gets URLs
 * from pushes and popups and must keep ignoring other schemes. False when no app can open it.
 */
export async function openContact(url: `mailto:${string}` | `tel:${string}`): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch (e) {
    logger.warn('links', `could not open ${url}`, e);
    return false;
  }
}

/** Push payload → screen (guide §12, api-contract §14). */
export function routeForPush(data: Record<string, string | undefined>): string {
  if (data.type === 'WEEKLY_QUIZ_LIVE') return '/weekly-quiz';
  if ((data.type === 'NEW_CALL' || data.type === 'NEW_MESSAGE' || !data.type) && data.callId) {
    return `/calls/${data.callId}`;
  }
  if (data.url) return resolveAppPath(data.url) ?? '/calls';
  return '/calls';
}
