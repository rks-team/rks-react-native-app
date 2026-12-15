import { type Href, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { esignApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Me } from '@/api/types';
import { useSessionStore } from '@/store/sessionStore';

import { saveSigningSession } from './signingSession';

/**
 * T3.6 E-sign helpers (flows §8). Only `GET /esign/status` decides whether the agreement is
 * signed; nothing Digio's page says (redirect parameters included) is trusted.
 */

export const ESIGN_ROUTE = '/esign' as Href;

/**
 * Where Digio sends the WebView when signing ends. The page is never loaded: the WebView stops
 * any navigation to it and reads the result instead.
 */
export const ESIGN_REDIRECT_URL = 'https://www.rajeshkumarsodhani.com/esign-complete';

export const PHONE_RE = /^[6-9]\d{9}$/;

/** Last 10 digits of a stored mobile number ("+91 98765 43210" → "9876543210"). */
export function tenDigitPhone(value: string | undefined | null): string {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * The user's mobile for checkout: the profile number, or else the Aadhaar-linked e-sign phone
 * (Google accounts have no profile number until the server copies the e-sign phone over).
 * '' when neither is a valid 10-digit mobile.
 */
export function profileMobile(user: Pick<Me, 'mobileNumber' | 'eSignPhone'> | null | undefined): string {
  const own = tenDigitPhone(user?.mobileNumber);
  if (PHONE_RE.test(own)) return own;
  const signed = tenDigitPhone(user?.eSignPhone);
  return PHONE_RE.test(signed) ? signed : '';
}

export function esignPrefill(user: Me | null): { name: string; phone: string } {
  return {
    name: (user?.eSignName || user?.name || '').trim(),
    phone: tenDigitPhone(user?.eSignPhone || user?.mobileNumber),
  };
}

/** The hosted signing URL with our redirect. */
export function withRedirect(signingUrl: string): string {
  const sep = signingUrl.includes('?') ? '&' : '?';
  return `${signingUrl}${sep}redirect_url=${encodeURIComponent(ESIGN_REDIRECT_URL)}`;
}

export function isRedirectUrl(url: string): boolean {
  return url.startsWith(ESIGN_REDIRECT_URL);
}

/** Digio adds `status` (success / cancel / fail…) to the redirect. Used only to pick the next screen. */
export function redirectStatus(url: string): string | null {
  const m = url.match(/[?&]status=([^&#]*)/);
  return m?.[1] !== undefined ? decodeURIComponent(m[1]).toLowerCase() : null;
}

/** Starts a signing session. Throws ApiError; returns null when the agreement is already signed. */
export async function startSigning(body: { name: string; phone: string }): Promise<string | null> {
  const res = await esignApi.initiate(body);
  if (res.alreadySigned) {
    await useSessionStore.getState().refreshUser();
    return null;
  }
  if (!res.signingUrl) {
    // Backend without the 2026-12-11 change (docs/backend-changes.md).
    throw new Error('E-sign is not available right now. Please try again later.');
  }
  return withRedirect(res.signingUrl);
}

export function openSigning(url: string, body: { name: string; phone: string }) {
  router.push({ pathname: ESIGN_ROUTE as never, params: { url, name: body.name, phone: body.phone } });
  const userId = useSessionStore.getState().user?._id;
  if (userId) void saveSigningSession({ userId, url, name: body.name, phone: body.phone });
}

export function initiateErrorMessage(e: unknown): string {
  if (e instanceof Error && !('status' in e)) return e.message;
  const err = toApiError(e);
  if (err.status === 400) return err.message;
  if (typeof err.status === 'number' && err.status >= 500) {
    return 'We could not start e-sign. Please try again in a moment.';
  }
  return err.message;
}

/** One status check. Refreshes the user when signed. */
export async function checkSigned(): Promise<'signed' | 'pending' | 'no-document' | 'error'> {
  try {
    const res = await esignApi.status();
    if (res.signed) {
      await useSessionStore.getState().refreshUser();
      return 'signed';
    }
    return 'pending';
  } catch (e) {
    return toApiError(e).status === 400 ? 'no-document' : 'error';
  }
}

export type ConfirmState = 'idle' | 'checking' | 'signed' | 'timeout' | 'no-document' | 'error';

const POLL_EVERY_MS = 3000;
const POLL_FOR_MS = 30000;

/**
 * Confirms a signature: checks now, then every 3s for up to 30s (the webhook can lag).
 * `confirm()` restarts the loop ("Check Again").
 */
export function useConfirmSignature() {
  const [state, setState] = useState<ConfirmState>('idle');
  const runId = useRef(0);

  useEffect(
    () => () => {
      runId.current += 1; // stop any loop on unmount
    },
    [],
  );

  const confirm = useCallback(async () => {
    const id = ++runId.current;
    setState('checking');
    const deadline = Date.now() + POLL_FOR_MS;
    for (;;) {
      const result = await checkSigned();
      if (id !== runId.current) return;
      if (result === 'signed' || result === 'no-document') {
        setState(result);
        return;
      }
      if (Date.now() + POLL_EVERY_MS > deadline) {
        setState(result === 'error' ? 'error' : 'timeout');
        return;
      }
      await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
      if (id !== runId.current) return;
    }
  }, []);

  return { state, confirm };
}
