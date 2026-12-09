import { type AxiosRequestConfig, create } from 'axios';

import { env } from '@/config/env';
import { logger } from '@/lib/logger';

import { ApiError, FORCED_LOGOUT_CODES, toApiError } from './errors';

/**
 * The one HTTP client (guide §5: no fetch/axios elsewhere).
 * The session layer plugs in the token getter and the logout handler, so this file has no store imports.
 */
let getToken: () => string | null = () => null;
let onUnauthorized: (reason: 'forced' | 'invalid') => void = () => undefined;

export function configureApiAuth(options: {
  getToken: () => string | null;
  onUnauthorized: (reason: 'forced' | 'invalid') => void;
}) {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
}

export const http = create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error);
    const hadToken = !!getToken();
    if (apiError.status === 401 && hadToken) {
      if (apiError.code && (FORCED_LOGOUT_CODES as readonly string[]).includes(apiError.code)) {
        onUnauthorized('forced');
      } else if (!apiError.code && /^not authorized/i.test(apiError.message)) {
        // Expired / invalid token (api-contract §0.3). Screen-level 401s such as
        // "Incorrect password." on delete-account do not match and are left to the screen.
        onUnauthorized('invalid');
      }
    }
    if (apiError.status !== 401) {
      logger.debug('api', `${String(apiError.status)} ${apiError.message}`);
    }
    return Promise.reject(apiError);
  },
);

/** Typed helpers returning the response body. */
export const api = {
  get: <T>(url: string, config?: AxiosRequestConfig) => http.get<T>(url, config).then((r) => r.data),
  post: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    http.post<T>(url, body, config).then((r) => r.data),
  put: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    http.put<T>(url, body, config).then((r) => r.data),
  delete: <T>(url: string, config?: AxiosRequestConfig) => http.delete<T>(url, config).then((r) => r.data),
};

export type UploadFile = { uri: string; name: string; type: string };

/**
 * T2.1.4: build multipart bodies (admin call attachments, max 5 files).
 * Arrays and objects are sent as JSON strings; files under `fileField`.
 */
export function toFormData(
  fields: Record<string, string | number | boolean | null | undefined | object>,
  files: UploadFile[] = [],
  fileField = 'attachments',
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  }
  for (const file of files) {
    // React Native's FormData accepts { uri, name, type } file parts.
    form.append(fileField, file as unknown as Blob);
  }
  return form;
}

export const multipartConfig: AxiosRequestConfig = {
  headers: { 'Content-Type': 'multipart/form-data' },
  timeout: 60_000,
  transformRequest: (data: unknown) => data,
};

export { ApiError };
