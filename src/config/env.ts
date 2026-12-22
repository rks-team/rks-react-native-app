/**
 * Typed, validated app configuration from EXPO_PUBLIC_* variables.
 * Expo only inlines variables accessed with static dot notation (process.env.EXPO_PUBLIC_X),
 * so every variable is read explicitly below. See .env.example.
 */

export type AppEnv = 'development' | 'preview' | 'production';
export type DigioEnv = 'sandbox' | 'production';

const APP_ENVS: readonly AppEnv[] = ['development', 'preview', 'production'];
const DIGIO_ENVS: readonly DigioEnv[] = ['sandbox', 'production'];

function oneOf<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Backend origin without a trailing slash and without /api, e.g. https://api.example.com */
function normalizeOrigin(raw: string | undefined): string {
  const value = (raw ?? '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  return value;
}

const appEnv = oneOf(process.env.EXPO_PUBLIC_APP_ENV, APP_ENVS, 'development');
const backendOrigin = normalizeOrigin(process.env.EXPO_PUBLIC_BACKEND_ORIGIN);

export const env = {
  appEnv,
  isProduction: appEnv === 'production',
  /** e.g. https://api.example.com */
  backendOrigin,
  /** REST base: <origin>/api */
  apiUrl: `${backendOrigin}/api`,
  /** Socket.IO server (default namespace) */
  socketUrl: backendOrigin,
  /** Uploaded files: <origin>/uploads/<file> */
  uploadsUrl: `${backendOrigin}/uploads`,
  razorpayKeyId: (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID ?? '').trim(),
  googleWebClientId: (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim(),
  googleIosClientId: (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim(),
  digioEnv: oneOf(process.env.EXPO_PUBLIC_DIGIO_ENV, DIGIO_ENVS, 'sandbox'),
  /** T8.7 iOS purchases: origin of the website (rks_frontend) that serves /ios-checkout. */
  checkoutUrl: (process.env.EXPO_PUBLIC_CHECKOUT_URL ?? '').trim().replace(/\/+$/, ''),
} as const;

/** Problems with the configuration, shown on the dev screen and logged at startup. */
export function getConfigProblems(): string[] {
  const problems: string[] = [];
  if (!env.backendOrigin) problems.push('EXPO_PUBLIC_BACKEND_ORIGIN is not set');
  else if (!/^https?:\/\//.test(env.backendOrigin))
    problems.push('EXPO_PUBLIC_BACKEND_ORIGIN must start with http:// or https://');
  else if (env.isProduction && !env.backendOrigin.startsWith('https://'))
    problems.push('Production must use an https backend');
  if (env.isProduction && env.razorpayKeyId.startsWith('rzp_test_'))
    problems.push('Production build is using a Razorpay TEST key');
  if (!env.checkoutUrl) problems.push('EXPO_PUBLIC_CHECKOUT_URL is not set (iOS purchases need it)');
  else if (env.isProduction && !env.checkoutUrl.startsWith('https://'))
    problems.push('Production must use an https checkout website');
  if (env.isProduction && env.digioEnv !== 'production')
    problems.push('Production build is using the Digio sandbox');
  return problems;
}
