/**
 * Minimal logger: silent in production builds, prefixed in development.
 * Never log tokens, passwords, OTPs or payment signatures.
 */
import { env } from '@/config/env';

type Level = 'debug' | 'info' | 'warn' | 'error';

function log(level: Level, scope: string, message: string, data?: unknown) {
  if (env.isProduction && level !== 'error') return;
  const line = `[${scope}] ${message}`;
  const args = data === undefined ? [line] : [line, data];
  (level === 'debug' ? console.log : console[level])(...args);
}

export const logger = {
  debug: (scope: string, message: string, data?: unknown) => log('debug', scope, message, data),
  info: (scope: string, message: string, data?: unknown) => log('info', scope, message, data),
  warn: (scope: string, message: string, data?: unknown) => log('warn', scope, message, data),
  error: (scope: string, message: string, data?: unknown) => log('error', scope, message, data),
};
