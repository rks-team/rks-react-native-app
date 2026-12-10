/** Client-side checks for the auth forms (flows §4). Messages follow the brand voice (guide §6.6). */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

export const PASSWORD_MIN = 6;
export const OTP_LENGTH = 6;

/** The backend stores emails lowercased and trimmed (user model), so send them the same way. */
export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Digits only, without a leading +91 / 0 the user may have pasted. */
export function normaliseMobile(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits.slice(0, 10);
}

export function validateEmail(value: string): string | undefined {
  const email = normaliseEmail(value);
  if (!email) return 'Enter your email address.';
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address.';
  return undefined;
}

export function validateRequiredPassword(value: string): string | undefined {
  return value ? undefined : 'Enter your password.';
}

export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Choose a password.';
  if (value.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  return undefined;
}

export function validateName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return 'Enter your full name.';
  if (name.length < 2) return 'Enter your full name.';
  return undefined;
}

export function validateMobile(value: string): string | undefined {
  const mobile = normaliseMobile(value);
  if (!mobile) return 'Enter your mobile number.';
  if (!MOBILE_RE.test(mobile)) return 'Enter a valid 10-digit mobile number.';
  return undefined;
}

export function validateOtp(value: string): string | undefined {
  if (value.length !== OTP_LENGTH) return `Enter the ${OTP_LENGTH}-digit code.`;
  return undefined;
}
