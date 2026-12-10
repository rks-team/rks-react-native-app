import { api } from './client';
import type {
  AuthResponse,
  ChatMessage,
  DailyCall,
  DashboardData,
  LandingData,
  LaunchPopup,
  Me,
  Membership,
  MessageResponse,
  Plan,
  Quote,
  QuizSettings,
  RazorpayOrder,
  VerifyPaymentBody,
  VideoQuizActive,
  VideoQuizVisibility,
} from './types';

/**
 * Typed endpoint functions (docs/api-contract.md). Feature-specific endpoints are added with
 * their feature in Phase 3/4; the ones the core plumbing needs live here.
 */
export const authApi = {
  login: (body: { email: string; password: string }) => api.post<AuthResponse>('/auth/login', body),
  signup: (body: { name: string; email: string; password: string; mobileNumber: string }) =>
    api.post<MessageResponse>('/auth/signup', body),
  verifyOtp: (body: { email: string; otp: string }) => api.post<AuthResponse>('/auth/verify-otp', body),
  resendOtp: (body: { email: string }) => api.post<MessageResponse>('/auth/resend-otp', body),
  forgotPassword: (body: { email: string }) => api.post<MessageResponse>('/auth/forgot-password', body),
  resetPassword: (body: { email: string; otp: string; newPassword: string }) =>
    api.post<MessageResponse>('/auth/reset-password', body),
  google: (idToken: string) => api.post<AuthResponse>('/auth/google', { token: idToken }),
  me: () => api.get<Me>('/auth/me'),
  updateKyc: (body: { panNumber: string; dob: string }) =>
    api.put<{ success: boolean; message: string; user: Me }>('/auth/update-kyc', body),
  registerPushToken: (body: {
    token: string;
    appVersion: string;
    appVersionCode: number;
    platform: 'android' | 'ios';
  }) => api.post<MessageResponse>('/auth/fcm-token', body),
  removePushToken: (token: string) => api.post<MessageResponse>('/auth/fcm-token/remove', { token }),
  cancelDeletion: (body: { email: string; password: string }) =>
    api.post<AuthResponse & MessageResponse>('/auth/delete-account/cancel', body),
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
    body:
      { callId: string; couponCode?: string } | { planName: string; duration: string; couponCode?: string },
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
};

export const videoQuizApi = {
  visibility: () => api.get<VideoQuizVisibility>('/video-quiz/visibility'),
  active: () => api.get<VideoQuizActive>('/video-quiz/active'),
};

/** Query keys in one place so invalidation stays consistent. */
export const queryKeys = {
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
  quizSettings: ['quiz', 'settings'] as const,
  videoQuizVisibility: ['video-quiz', 'visibility'] as const,
};
