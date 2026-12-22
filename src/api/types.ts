/** Shared backend types (docs/api-contract.md §1). Keep in sync with the contract. */

export type Role = 'user' | 'admin';
export type ESignStatus = 'none' | 'pending' | 'signed';
export type AccountStatus = 'active' | 'pending_deletion' | 'deleted';
export type Provider = 'email' | 'google' | 'apple';
export type Duration = 'monthly' | 'quarterly' | 'halfYearly' | 'yearly';

/** T8.7 iOS web checkout: what the one-time code is for. */
export type WebHandoffTarget =
  | { type: 'call'; callId: string }
  | { type: 'membership'; planName: string; duration: Duration };

/** Returned by login / verify-otp / google / delete-account/cancel. */
export interface AuthResponse {
  id: string;
  /** T8.7.9: missing for Apple accounts whose Apple ID has no email (phone-only); added later via /auth/add-email. */
  email?: string;
  name: string;
  role: Role;
  mobileNumber: string;
  eSignName: string;
  eSignPhone: string;
  eSignStatus: ESignStatus;
  panNumber: string;
  dob: string;
  token: string;
}

/** GET /auth/me (the user document minus secrets). */
export interface Me {
  _id: string;
  name: string;
  /** T8.7.9: missing for Apple accounts whose Apple ID has no email (phone-only). */
  email?: string;
  mobileNumber: string;
  role: Role;
  provider: Provider;
  isVerified: boolean;
  dob: string;
  panNumber: string;
  address: string;
  state: string;
  pinCode: string;
  eSignName: string;
  eSignPhone: string;
  eSignDocumentId: string;
  eSignStatus: ESignStatus;
  accountStatus: AccountStatus;
  /** Apple App Review demo account: admin is read-only, user cannot change login details. */
  isDemo?: boolean;
  deletionRequestedAt: string | null;
  deletionScheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageResponse {
  message: string;
}

export interface QuizSettings {
  success: boolean;
  quizEnabled: boolean;
  questionDurationSeconds: number;
}

export interface VideoQuizVisibility {
  success: boolean;
  videoQuizWinnerOnly: boolean;
  videoQuizHidden: boolean;
  isWinner: boolean;
  visible: boolean;
}

/** GET /landing (api-contract §3) */
export interface LandingCall {
  _id: string;
  title: string;
  /** Rupees before GST, as a string. */
  unlockPrice: string;
  createdAt: string;
}

export interface AppVersionInfo {
  latestVersion: string;
  latestVersionCode: number;
  minRequiredVersion: number;
  updateUrl: string;
  webUrl: string;
  releaseNotes: string;
}

export interface LandingData {
  calls: LandingCall[];
  appVersion: AppVersionInfo;
}

/** GET /dashboard (api-contract §3) */
export interface DashboardData {
  user: { name?: string; isVerified?: boolean };
  memberships: { planName: string; expiryDate: string; isActive: boolean }[];
  stats: { callsToday: number };
  recentUpdates: { _id: string; title: string; createdAt: string; type: 'CALL' | 'MESSAGE' }[];
}

/** GET /popup → data (api-contract §12) */
export interface LaunchPopup {
  isEnabled: boolean;
  imageUrl: string;
  targetUrl: string;
  buttonText: string;
  title: string;
  expiresAt: string | null;
}

/** Daily call / message as users see it (api-contract §1, §4). Locked calls hide the content fields. */
export interface Attachment {
  fileName: string;
  filePath: string;
  /** MIME type. */
  fileType: string;
}

export interface DailyCall {
  id: string;
  _id?: string;
  type: 'CALL' | 'MESSAGE';
  title: string;
  scrip?: string;
  /** Rupees before GST; 0 = free. */
  price: number;
  publishedAt: string;
  createdAt?: string;
  replyTo: { id: string; title: string } | null;
  isUnlocked: boolean;
  isPurchased: boolean;
  rationale: string;
  additionalComments: string;
  attachments: Attachment[];
  /** Admin feed only. */
  purchaseCount?: number;
  /** Admin feed only (₹). */
  totalRevenue?: number;
}

/** POST /payment/quote → quote (₹). */
export interface Quote {
  kind: 'membership' | 'call';
  planName?: string;
  duration?: Duration;
  callId?: string;
  title?: string;
  currency: 'INR';
  base: number;
  discount: number;
  discountedBase: number;
  gst: number;
  total: number;
  coupon: null | { code: string; type: 'plan' | 'winner'; discountPercentage?: number };
}

/** Plan prices are rupees before GST; null = duration not offered. */
export type Pricing = Record<Duration, number | null>;

/** GET /plans/getAllPlans. `coupons` holds secret codes: never display them. */
export interface Plan {
  _id: string;
  name: string;
  description: string;
  pricing: Pricing;
  coupons?: PlanCoupon[];
  createdAt: string;
  updatedAt: string;
}

/** GET /memberships: the latest membership per plan, newest first, status already effective. */
export interface Membership {
  _id: string;
  planName: string;
  duration: Duration;
  startDate: string;
  expiryDate: string;
  status: 'active' | 'expired' | 'cancelled';
  /** Paise. */
  amountPaid: number;
  createdAt: string;
  updatedAt: string;
}

/** GET /chat/get/:planName (pages are oldest → newest). */
export interface ChatMessage {
  _id: string;
  planName: string;
  content: string;
  author: { _id: string; name: string };
  replyTo: (Omit<ChatMessage, 'replyTo'> & { replyTo: string | null }) | null;
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The quiz-winner coupon, from GET /video-quiz/active (only the fields checkout needs). */
export interface VideoQuizWinner {
  isWinner: true;
  couponCode: string;
  discountPercentage: number;
  applicableFor: 'calls' | 'membership' | 'both';
  maxDiscountRupees: number | null;
  expiresAt: string;
  isRedeemed: boolean;
}

export interface VideoQuizPrize {
  enabled: true;
  discountPercentage: number;
  applicableFor: 'calls' | 'membership' | 'both';
  maxDiscountRupees: number | null;
  validityDays: number;
}

/** A question while playing (no answers) or in review (with answers). */
export interface VideoQuizQuestion {
  questionIndex: number;
  _id?: string;
  questionText: string;
  options: string[];
  timerSeconds?: number;
  correctOptionIndex?: number;
  explanation?: string;
}

export interface VideoQuizAttempt {
  _id: string;
  quizId: string;
  answers: {
    questionIndex: number;
    questionText: string;
    selectedOption: number | null;
    correctOption: number;
    isCorrect: boolean;
    timeTakenSeconds: number;
  }[];
  totalScore: number;
  totalQuestions: number;
  totalTimeTaken: number;
  status: string;
  completedAt: string;
}

export interface VideoQuiz {
  _id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl?: string;
  totalQuestions: number;
  prize: VideoQuizPrize | null;
  questions: VideoQuizQuestion[];
  winner?: VideoQuizWinner | { isWinner: false; name?: string } | null;
  leaderboard?: { rank: number; displayName: string; score: number }[];
}

/** GET /video-quiz/active (api-contract §10). */
export interface VideoQuizActive {
  success: boolean;
  active: boolean;
  hidden?: boolean;
  message?: string;
  isEnded?: boolean;
  alreadyAttempted?: boolean;
  quiz?: VideoQuiz;
  attempt?: VideoQuizAttempt | null;
}

/** POST /payment/create-order (amount in paise; the server prices the order). */
export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: 'INR';
  receipt: string;
  status: string;
  key_id: string;
  notes: Record<string, string>;
}

/** Body of POST /payment/verify-payment. */
export interface VerifyPaymentBody {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  planName?: string;
  duration?: Duration;
  callId?: string;
  couponCode?: string;
  isBusiness?: boolean;
  companyName?: string;
  gstNumber?: string;
  email?: string;
  address?: string;
  state?: string;
  pinCode?: string;
  panNumber?: string;
  dob?: string;
}

/** Live quiz (api-contract §9). */
export interface LiveQuestion {
  id: string;
  questionText: string;
  options: string[];
  durationSeconds: number;
}

export interface LiveQuizActive {
  success: boolean;
  active: boolean;
  question: LiveQuestion | null;
  serverStartTime?: string;
  serverEndTime?: string;
  remainingSeconds?: number;
  userHasAnswered?: boolean;
  userAnswer?: { selectedOptionIndex: number; isCorrect: boolean; timeTakenSeconds: number } | null;
}

export interface LiveQuizHistoryItem {
  id: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  createdAt: string;
  userAnswer: null | {
    selectedOptionIndex: number;
    isCorrect: boolean;
    timeTakenSeconds: number;
    submittedAt: string;
  };
}

/* ───────────── Admin (api-contract §4, §5, §11) ───────────── */

export interface PlanCoupon {
  code: string;
  pricing: Pricing;
}

export interface PlanInput {
  name: string;
  description: string;
  pricing: Pricing;
  coupons: PlanCoupon[];
}

/** GET /daily-calls/admin/all item (raw document + stats). */
export interface AdminDailyCall {
  _id: string;
  type: 'CALL' | 'MESSAGE';
  title: string;
  price: number;
  rationale: string;
  additionalComments: string;
  replyTo: { _id: string; title: string } | string | null;
  attachments: Attachment[];
  publishedAt: string;
  createdAt: string;
  purchaseCount: number;
  totalRevenue: number;
}

export interface AdminStats {
  totalUsers: number;
  callsPostedToday: number;
  todayRevenue: number;
}

export type UserTab = 'subscribed' | 'nonsubscribed' | 'all';

export interface AdminUser {
  _id: string;
  name: string;
  /** T8.7.9: Apple accounts may have none. */
  email?: string;
  mobileNumber?: string;
  role: Role;
  createdAt: string;
  address?: string;
  state?: string;
  pinCode?: string;
  panNumber?: string;
  dob?: string;
  /** T8.3: sent by the backend from 2026-12-18; older backends leave it out (treat as email). */
  provider?: Provider;
  eSignName?: string;
  eSignPhone?: string;
  accountStatus?: string;
  deletedAt?: string | null;
  memberships: {
    _id: string;
    planName: string;
    duration: Duration;
    status: string;
    startDate: string;
    expiryDate: string;
    /** Paise. */
    amountPaid: number;
    razorpayPaymentId?: string;
  }[];
  unlockedCalls: { callId: string; title: string; purchasedAt: string; /** Paise. */ amountPaid: number }[];
  /** ₹ */
  unlockedCallsTotal: number;
  membershipsTotal: number;
  totalAmountPaid: number;
  planName?: string;
  status?: string;
  expiryDate?: string;
}

export interface AdminUsersPage {
  subscribedCount: number;
  nonSubscribedCount: number;
  totalUsers: number;
  page: number;
  hasMore: boolean;
  totalFilteredItems: number;
  users: AdminUser[];
}

export interface AdminUsersExport {
  subscribedUsers: AdminUser[];
  nonSubscribedUsers: AdminUser[];
  allUsers: AdminUser[];
}

export interface UnlockedCallsReport {
  summary: {
    totalRevenue: number;
    totalTaxableAmount: number;
    totalGST: number;
    totalPurchases: number;
    uniqueBuyers: number;
  };
  purchases: {
    _id: string;
    purchasedAt: string;
    razorpayPaymentId: string;
    userName: string;
    mobileNumber?: string;
    email: string;
    panNumber?: string;
    dob?: string;
    callTitle: string;
    grossAmount: number;
    taxableAmount: number;
    gstAmount: number;
  }[];
}

/** POST /esign/initiate */
export type ESignInitiateResponse =
  | { success: true; alreadySigned: true; message: string }
  | {
      success: true;
      alreadySigned?: undefined;
      documentId: string;
      identifier: string;
      /** Digio hosted signing page (with access token); the app adds `&redirect_url=`. */
      signingUrl?: string;
      accessTokenValidTill?: string | null;
      eSignName: string;
      eSignPhone: string;
    };

/** GET /esign/status */
export type ESignStatusResponse = { signed: true } | { signed: false; status?: string };
