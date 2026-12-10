import { api } from './client';
import type {
  AuthResponse,
  DashboardData,
  LandingData,
  LaunchPopup,
  Me,
  MessageResponse,
  QuizSettings,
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

export const quizApi = {
  settings: () => api.get<QuizSettings>('/quiz/settings'),
};

export const videoQuizApi = {
  visibility: () => api.get<VideoQuizVisibility>('/video-quiz/visibility'),
};

/** Query keys in one place so invalidation stays consistent. */
export const queryKeys = {
  me: ['me'] as const,
  landing: ['landing'] as const,
  dashboard: ['dashboard'] as const,
  popup: ['popup'] as const,
  quizSettings: ['quiz', 'settings'] as const,
  videoQuizVisibility: ['video-quiz', 'visibility'] as const,
};
