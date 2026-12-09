import { differenceInCalendarDays } from 'date-fns';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';

/** T2.4.5: every date is displayed in IST (api-contract §0.5). */
export const IST = 'Asia/Kolkata';

type DateInput = string | number | Date | null | undefined;

function toDate(input: DateInput): Date | null {
  if (input === null || input === undefined || input === '') return null;
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "9 Dec 2026" */
export function formatDate(input: DateInput): string {
  const d = toDate(input);
  return d ? formatInTimeZone(d, IST, 'd MMM yyyy') : '';
}

/** "9:41 AM" */
export function formatTime(input: DateInput): string {
  const d = toDate(input);
  return d ? formatInTimeZone(d, IST, 'h:mm a') : '';
}

/** "9 Dec 2026, 9:41 AM" */
export function formatDateTime(input: DateInput): string {
  const d = toDate(input);
  return d ? formatInTimeZone(d, IST, 'd MMM yyyy, h:mm a') : '';
}

/** "Today", "Yesterday", or "Tue, 8 Dec" (calls feed day separators), in IST. */
export function formatDayLabel(input: DateInput, now: Date = new Date()): string {
  const d = toDate(input);
  if (!d) return '';
  const diff = differenceInCalendarDays(toZonedTime(now, IST), toZonedTime(d, IST));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const sameYear = formatInTimeZone(d, IST, 'yyyy') === formatInTimeZone(now, IST, 'yyyy');
  return formatInTimeZone(d, IST, sameYear ? 'EEE, d MMM' : 'd MMM yyyy');
}

/** Today's date in IST as YYYY-MM-DD (backend "today"). */
export function todayIST(now: Date = new Date()): string {
  return formatInTimeZone(now, IST, 'yyyy-MM-dd');
}

/** Indian digit grouping (1,23,456.50) without relying on Intl support. */
function groupIndian(intPart: string): string {
  if (intPart.length <= 3) return intPart;
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/**
 * Rupees → "₹1,23,456" or "₹1,23,456.50".
 * `decimals: 'auto'` shows paise only when there are any.
 */
export function formatRupees(amount: number | null | undefined, decimals: 0 | 2 | 'auto' = 'auto'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '';
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const places = decimals === 'auto' ? (Number.isInteger(Math.round(abs * 100) / 100) ? 0 : 2) : decimals;
  const [int, frac] = abs.toFixed(places).split('.');
  return `${negative ? '−' : ''}₹${groupIndian(int ?? '0')}${frac ? `.${frac}` : ''}`;
}

/** Paise (Razorpay amounts, Membership.amountPaid) → "₹1,234.50". */
export function formatPaise(paise: number | null | undefined): string {
  return paise === null || paise === undefined ? '' : formatRupees(paise / 100);
}
