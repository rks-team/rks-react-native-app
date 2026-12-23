import type { IconName } from '@/components/ui';

/**
 * Static Landing content, taken from the old app (rks_mobile LandingPage) and adjusted to the
 * brand voice (guide §6.6): no "100%", no success-rate or return claims, no exclamation marks.
 * Plan prices are NOT shown here (they change); the Plans screen shows live prices.
 */

export const TICKER_ITEMS = [
  '36+ Years',
  'SEBI Registered RA',
  'Option Calls',
  'Nifty & BankNifty',
  'Cash Equity',
  'Research First',
];

export const CREDENTIALS: { label: string; value: string; sub: string; icon: IconName }[] = [
  { label: 'Experience', value: '36+ Years', sub: 'Market veteran', icon: 'time-outline' },
  { label: 'Compliance', value: 'SEBI Reg.', sub: 'INH000011936', icon: 'shield-checkmark-outline' },
  { label: 'BSE Enlisted', value: '#5761', sub: 'Research Analyst', icon: 'business-outline' },
  { label: 'Discipline', value: 'Zero Tips', sub: 'Strict research', icon: 'locate-outline' },
];

export const VISION = {
  body:
    'Rajesh Kumar Sodhani is a SEBI Registered Research Analyst with over 36 years in the Indian ' +
    'capital markets. Known as the "Financial Doctor of Bharat", he has spent decades studying ' +
    'markets, businesses and investment opportunities across market cycles.',
  quote:
    'Capital protection first, profit second. If you survive the downturns, market compounding ' +
    'does the heavy lifting.',
  badges: [
    { label: 'CNBC Awaaz & Zee Business speaker', icon: 'tv-outline' as IconName },
    { label: 'MDRT / COT recognised', icon: 'star-outline' as IconName },
  ],
};

export const PLAN_GROUPS: { title: string; features: string[]; badge?: string }[] = [
  {
    title: 'Cash Super Premium Group',
    features: [
      '28–34 researched cash equity ideas every month',
      'Short-term investment opportunities',
      'Medium-term investment opportunities',
    ],
  },
  {
    title: 'Option Group',
    badge: 'Most Popular',
    features: [
      '20–30 researched option calls every month',
      'Focused on option buy/sell calls',
      'Research-backed trading opportunities',
    ],
  },
  {
    title: 'Nifty & BankNifty',
    features: ['2–4 Nifty & BankNifty buy/sell opportunities daily', 'Focused on Nifty & BankNifty only'],
  },
];

export const CONTACT = {
  email: 'raj.sodhani2609@gmail.com',
  phone: '+91 92516 72871',
  phoneHref: 'tel:+919251672871' as const,
};

/** App Store 5.1.1(i): the policy must be easy to reach inside the app too (Profile, Create Account). */
export const PRIVACY_POLICY_URL = 'https://rajeshkumarsodhani.com/privacy-policy';

export const SOCIAL_LINKS: { label: string; url: string; icon: IconName }[] = [
  {
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/rajesh-kumar-sodhani-cpfa-a9b0881a/',
    icon: 'logo-linkedin',
  },
  { label: 'X', url: 'https://x.com/rajsodhani', icon: 'logo-twitter' },
  { label: 'Facebook', url: 'https://www.facebook.com/rajesh.sodhani', icon: 'logo-facebook' },
  { label: 'YouTube', url: 'https://www.youtube.com/@rajsodhani', icon: 'logo-youtube' },
  { label: 'Instagram', url: 'https://www.instagram.com/rajeshkumarsodhani_26/', icon: 'logo-instagram' },
];
