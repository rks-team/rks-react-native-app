import type { Me } from '@/api/types';
import { profileMobile } from '@/features/esign/esign';

/**
 * Billing details on the Subscribe screen (flows §7.3). Sent with verify-payment (T3.5) and
 * used for the invoice; name and mobile also prefill Razorpay. PAN/DOB come from KYC.
 */
export type Billing = {
  isBusiness: boolean;
  firstName: string;
  lastName: string;
  companyName: string;
  gstNumber: string;
  email: string;
  mobile: string;
  address: string;
  state: string;
  pinCode: string;
};

export type BillingErrors = Partial<Record<keyof Billing, string>>;

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9]\d{9}$/;
const PIN_RE = /^[1-9]\d{5}$/;
/** 2-digit state code, PAN, entity number, 'Z', check character. */
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Profile state as saved by the old app (any case, extra spaces) → our list entry, or ''. */
function matchState(raw: string | undefined): string {
  const key = (raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return INDIAN_STATES.find((s) => s.toLowerCase() === key) ?? '';
}

export function billingFromProfile(user: Me | null): Billing {
  const [first = '', ...rest] = (user?.name ?? '').trim().split(/\s+/);
  const mobile = profileMobile(user);
  return {
    isBusiness: false,
    firstName: first,
    lastName: rest.join(' '),
    companyName: '',
    gstNumber: '',
    email: user?.email ?? '',
    mobile,
    address: user?.address ?? '',
    state: matchState(user?.state),
    pinCode: user?.pinCode ?? '',
  };
}

export function validateBilling(b: Billing): BillingErrors {
  const e: BillingErrors = {};
  if (b.isBusiness) {
    if (!b.companyName.trim()) e.companyName = 'Enter the company name.';
    if (!GSTIN_RE.test(b.gstNumber.trim().toUpperCase())) e.gstNumber = 'Enter a valid 15-character GSTIN.';
  } else {
    if (!b.firstName.trim()) e.firstName = 'Enter your first name.';
    if (!b.lastName.trim()) e.lastName = 'Enter your last name.';
  }
  if (!EMAIL_RE.test(b.email.trim())) e.email = 'Enter a valid email address.';
  if (!MOBILE_RE.test(b.mobile)) e.mobile = 'Enter a valid 10-digit mobile number.';
  if (b.address.trim().length < 5) e.address = 'Enter your address.';
  if (!b.state) e.state = 'Choose your state.';
  if (!PIN_RE.test(b.pinCode)) e.pinCode = 'Enter a valid 6-digit PIN code.';
  return e;
}
