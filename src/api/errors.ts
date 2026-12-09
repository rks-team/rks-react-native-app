import { isAxiosError } from 'axios';

/** Every non-2xx response, timeout and network failure becomes this shape (api-contract §0.3). */
export class ApiError extends Error {
  readonly status: number | 'timeout' | 'network';
  readonly code?: string;
  readonly data?: unknown;

  constructor(status: ApiError['status'], message: string, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }

  get isNetwork() {
    return this.status === 'network' || this.status === 'timeout';
  }
}

/** Codes that end the session on any protected route. */
export const FORCED_LOGOUT_CODES = ['ACCOUNT_DEACTIVATED', 'TOKEN_REVOKED'] as const;

const GENERIC: Record<number, string> = {
  400: 'Please check the details and try again.',
  401: 'Please sign in again.',
  403: 'You do not have access to this.',
  404: 'We could not find that.',
  409: 'This already exists.',
  410: 'This is no longer available.',
  429: 'Too many attempts. Please wait a moment.',
};

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ApiError('timeout', 'The server took too long to respond. Please try again.');
    }
    const res = error.response;
    if (!res) return new ApiError('network', 'No connection. Check your internet and try again.');
    const body = res.data as unknown;
    let message: string | undefined;
    let code: string | undefined;
    if (body && typeof body === 'object') {
      const b = body as { message?: unknown; code?: unknown };
      if (typeof b.message === 'string') message = b.message;
      if (typeof b.code === 'string') code = b.code;
    } else if (typeof body === 'string' && body.trim() && body.length < 300 && !body.startsWith('<')) {
      message = body.trim();
    }
    const fallback = GENERIC[res.status] ?? 'Something went wrong. Please try again.';
    return new ApiError(res.status, message ?? fallback, code, body);
  }
  return new ApiError('network', 'Something went wrong. Please try again.');
}

/** Message for UI, whatever was thrown. */
export function errorMessage(error: unknown): string {
  return toApiError(error).message;
}
