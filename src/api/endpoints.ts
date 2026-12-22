import { api, multipartConfig, toFormData, type UploadFile } from './client';
import type {
  AdminDailyCall,
  AdminStats,
  AdminUsersExport,
  AdminUsersPage,
  AuthResponse,
  PlanInput,
  UnlockedCallsReport,
  UserTab,
  ChatMessage,
  DailyCall,
  DashboardData,
  ESignInitiateResponse,
  ESignStatusResponse,
  LandingData,
  LaunchPopup,
  Me,
  Membership,
  LiveQuizActive,
  LiveQuizHistoryItem,
  MessageResponse,
  Plan,
  Quote,
  QuizSettings,
  RazorpayOrder,
  VerifyPaymentBody,
  WebHandoffTarget,
  VideoQuizActive,
  VideoQuizAttempt,
  VideoQuizVisibility,
} from './types';

/**
 * Typed endpoint functions (docs/api-contract.md). Feature-specific endpoints are added with
 * their feature in Phase 3/4; the ones the core plumbing needs live here.
 */
export const accountApi = {
  changeEmail: (body: { newEmail: string; password: string }) =>
    api.post<{ message: string; email: string }>('/auth/change-email', body),
  /** Apple accounts may confirm with `appleIdentityToken` (a fresh Sign in with Apple) instead of `otp` (T8.7.9). */
  changePhone: (body: { newPhone: string; password?: string; otp?: string; appleIdentityToken?: string }) =>
    api.post<{ message: string; mobile: string }>('/auth/change-phone', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.post<MessageResponse>('/auth/change-password', body),
  actionOtp: () => api.post<MessageResponse>('/auth/action-otp'),
  /** T8.7.9: accounts with no email yet (phone-only Apple IDs). Emails a code to `email`. */
  addEmail: (body: { email: string }) => api.post<{ message: string; email: string }>('/auth/add-email', body),
  /** T8.7.9: saves the email once the code matches. */
  verifyAddEmail: (body: { otp: string }) =>
    api.post<{ message: string; email: string }>('/auth/add-email/verify', body),
  /**
   * Email accounts send `password`; accounts without one (Google, Apple) send the emailed `otp` (T8.2.1).
   * Apple accounts may send `appleIdentityToken` instead (T8.7.9: they may have no email).
   */
  deleteAccount: (body: { password: string } | { otp: string } | { appleIdentityToken: string }) =>
    api.post<{ message: string; accountStatus: string; deletionScheduledFor: string }>(
      '/auth/delete-account',
      body,
    ),
};

export const authApi = {
  /**
   * T8.7 iOS web checkout: a one-time code (5 minutes, single use) that signs the user in on the
   * website's /ios-checkout page for this purchase.
   */
  webHandoff: (target: WebHandoffTarget) =>
    api.post<{ code: string; expiresAt: string; target: WebHandoffTarget }>('/auth/web-handoff', { target }),
  login: (body: { email: string; password: string }) => api.post<AuthResponse>('/auth/login', body),
  signup: (body: { name: string; email: string; password: string; mobileNumber: string }) =>
    api.post<MessageResponse>('/auth/signup', body),
  verifyOtp: (body: { email: string; otp: string }) => api.post<AuthResponse>('/auth/verify-otp', body),
  resendOtp: (body: { email: string }) => api.post<MessageResponse>('/auth/resend-otp', body),
  forgotPassword: (body: { email: string }) => api.post<MessageResponse>('/auth/forgot-password', body),
  resetPassword: (body: { email: string; otp: string; newPassword: string }) =>
    api.post<MessageResponse>('/auth/reset-password', body),
  /** `restoreDeletion`: restore an account scheduled for deletion (T8.2.2, only inside the 48 hours). */
  google: (idToken: string, opts?: { restoreDeletion?: boolean }) =>
    api.post<AuthResponse>('/auth/google', { token: idToken, ...(opts?.restoreDeletion ? { restoreDeletion: true } : {}) }),
  /** T8.3 Sign in with Apple (iOS). `fullName` only arrives on the first sign-in; the email comes from the token. */
  apple: (body: {
    identityToken: string;
    authorizationCode?: string | null;
    fullName?: { givenName?: string | null; familyName?: string | null } | null;
    restoreDeletion?: boolean;
  }) => api.post<AuthResponse>('/auth/apple', body),
  me: () => api.get<Me>('/auth/me'),
  updateKyc: (body: { panNumber: string; dob: string }) =>
    api.put<{ success: boolean; message: string; user: Me }>('/auth/update-kyc', body),
  registerPushToken: (body: {
    token: string;
    appVersion: string;
    appVersionCode: number;
    platform: 'android' | 'ios';
    /** T8.4 iOS only: the token is a raw APNs device token that the backend sends straight to Apple. */
    pushService?: 'apns';
    /** T8.4 iOS only: APNs host the token belongs to (sandbox for Simulator/dev builds). */
    apnsEnvironment?: 'development' | 'production';
  }) => api.post<MessageResponse>('/auth/fcm-token', body),
  removePushToken: (token: string) => api.post<MessageResponse>('/auth/fcm-token/remove', { token }),
  cancelDeletion: (body: { email: string; password: string }) =>
    api.post<AuthResponse & MessageResponse>('/auth/delete-account/cancel', body),
};

/** E-sign (Digio). docs/api-contract.md §8; signingUrl added 2026-12-11 (docs/backend-changes.md). */
export const esignApi = {
  initiate: (body: { name: string; phone: string }) =>
    api.post<ESignInitiateResponse>('/esign/initiate', body),
  status: () => api.get<ESignStatusResponse>('/esign/status'),
};

export const homeApi = {
  landing: () => api.get<LandingData>('/landing'),
  dashboard: () => api.get<DashboardData>('/dashboard'),
  popup: () => api.get<{ success: boolean; data: LaunchPopup }>('/popup').then((r) => r.data),
};

export const callsApi = {
  /** Newest first. `beforeId` = cursor (items published before it); fewer than `limit` = end. */
  list: (params: { limit?: number; beforeId?: string; search?: string }) =>
    api.get<DailyCall[]>('/daily-calls', { params }),
  get: (id: string) => api.get<DailyCall>(`/daily-calls/${id}`),
};

export const paymentApi = {
  quote: (
    body:
      { callId: string; couponCode?: string } | { planName: string; duration: string; couponCode?: string },
  ) => api.post<{ success: boolean; quote: Quote }>('/payment/quote', body).then((r) => r.quote),
  /** No amount is sent: the server prices the order (B01). */
  createOrder: (
    body: (
      | { callId: string; couponCode?: string }
      | { planName: string; duration: string; couponCode?: string }
    ) & {
      /** Saved to the profile only when it has no mobile number. */
      mobileNumber?: string;
    },
  ) => api.post<RazorpayOrder>('/payment/create-order', body),
  /** Idempotent: a repeated call for the same order returns success again. */
  verify: (body: VerifyPaymentBody) =>
    api.post<{ status: 'success'; message: string; orderId?: string }>('/payment/verify-payment', body, {
      // The server checks Razorpay and emails the invoice before replying.
      timeout: 60_000,
    }),
};

export const plansApi = {
  all: () => api.get<Plan[]>('/plans/getAllPlans'),
  /** Latest membership per plan (signed in). */
  memberships: () => api.get<Membership[]>('/memberships'),
};

export const chatApi = {
  /** One page, oldest → newest. `beforeId` = the oldest loaded message. 403 = not an active member. */
  list: (planName: string, params: { limit?: number; beforeId?: string; search?: string }) =>
    api.get<ChatMessage[]>(`/chat/get/${encodeURIComponent(planName)}`, { params }),
};

export const quizApi = {
  settings: () => api.get<QuizSettings>('/quiz/settings'),
  active: () => api.get<LiveQuizActive>('/quiz/active'),
  submit: (body: { questionId: string; selectedOptionIndex: number }) =>
    api.post<{ success: boolean; answer: { selectedOptionIndex: number; timeTakenSeconds: number } }>(
      '/quiz/submit',
      body,
    ),
  history: () =>
    api.get<{ success: boolean; history: LiveQuizHistoryItem[] }>('/quiz/history').then((r) => r.history),
};

export const videoQuizApi = {
  visibility: () => api.get<VideoQuizVisibility>('/video-quiz/visibility'),
  active: () => api.get<VideoQuizActive>('/video-quiz/active'),
  submit: (body: {
    quizId: string;
    answers: { questionIndex: number; selectedOption: number | null; timeTakenSeconds: number }[];
  }) => api.post<{ success: boolean; attempt: VideoQuizAttempt }>('/video-quiz/submit', body),
};

/** Query keys in one place so invalidation stays consistent. */
/** Admin admin-feed item → the feed's DailyCall shape (admins see everything unlocked). */
function fromAdminCall(c: AdminDailyCall): DailyCall {
  const parent = c.replyTo && typeof c.replyTo === 'object' ? c.replyTo : null;
  return {
    ...c,
    id: c._id,
    replyTo: parent ? { id: parent._id, title: parent.title } : null,
    isUnlocked: true,
    isPurchased: false,
  };
}

export type CallFields = {
  type: 'CALL' | 'MESSAGE';
  title: string;
  price: number;
  rationale?: string;
  additionalComments?: string;
  replyTo?: string;
};

export const adminApi = {
  stats: () => api.get<{ stats: AdminStats }>('/admin/dashboard-stats').then((r) => r.stats),
  calls: (params: { limit?: number; beforeId?: string; search?: string }) =>
    api.get<AdminDailyCall[]>('/daily-calls/admin/all', { params }).then((list) => list.map(fromAdminCall)),
  createCall: (fields: CallFields, files: UploadFile[], onProgress?: (f: number) => void) =>
    api.post<DailyCall>('/daily-calls', toFormData(fields, files), {
      ...multipartConfig,
      onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
    }),
  updateCall: (
    id: string,
    fields: Partial<CallFields>,
    files: UploadFile[],
    onProgress?: (f: number) => void,
  ) =>
    api.put<DailyCall>(`/daily-calls/${id}`, toFormData(fields, files), {
      ...multipartConfig,
      onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
    }),
  deleteCall: (id: string) => api.delete<MessageResponse>(`/daily-calls/${id}`),
  planByName: (name: string) => api.get<Plan>(`/plans/by-name/${encodeURIComponent(name)}`),
  createPlan: (body: PlanInput) => api.post<Plan>('/plans/createPlan', body),
  updatePlan: (id: string, body: PlanInput) => api.put<Plan>(`/plans/update/${id}`, body),
  deletePlan: (id: string) => api.delete<MessageResponse>(`/plans/delete/${id}`),
  postChat: (body: { planName: string; content: string; replyTo?: string }) =>
    api.post<ChatMessage>('/chat/create', body),
  editChat: (id: string, content: string) => api.put<ChatMessage>(`/chat/edit/${id}`, { content }),
  deleteChat: (id: string) => api.delete<ChatMessage>(`/chat/delete/${id}`),
  users: (params: { page: number; limit?: number; tab: UserTab; search?: string }) =>
    api.get<AdminUsersPage>('/admin/all-user', { params: { limit: 20, ...params } }),
  exportUsers: (params: { tab: UserTab; search?: string }) =>
    api.get<AdminUsersExport>('/admin/all-user', { params: { ...params, exportAll: true }, timeout: 60_000 }),
  unlockedReport: (params: { fromDate: string; toDate: string }) =>
    api.get<UnlockedCallsReport>('/admin/unlocked-calls-report', { params }),
};

export const queryKeys = {
  adminStats: ['admin', 'stats'] as const,
  adminCalls: ['admin', 'calls'] as const,
  adminCallsSearch: (q: string) => ['admin', 'calls', 'search', q] as const,
  adminPlan: (name: string) => ['admin', 'plan', name] as const,
  adminUsers: (tab: string, q: string) => ['admin', 'users', tab, q] as const,
  adminReport: (from: string, to: string) => ['admin', 'report', from, to] as const,
  me: ['me'] as const,
  landing: ['landing'] as const,
  dashboard: ['dashboard'] as const,
  popup: ['popup'] as const,
  callsFeed: ['calls', 'feed'] as const,
  callsSearch: (q: string) => ['calls', 'search', q] as const,
  call: (id: string) => ['calls', 'detail', id] as const,
  quote: (key: string) => ['quote', key] as const,
  plans: ['plans'] as const,
  memberships: ['memberships'] as const,
  chat: (plan: string) => ['chat', plan] as const,
  chatSearch: (plan: string, q: string) => ['chat', plan, 'search', q] as const,
  videoQuizActive: ['video-quiz', 'active'] as const,
  liveQuizActive: ['quiz', 'active'] as const,
  liveQuizHistory: ['quiz', 'history'] as const,
  quizSettings: ['quiz', 'settings'] as const,
  videoQuizVisibility: ['video-quiz', 'visibility'] as const,
};
