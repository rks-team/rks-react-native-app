/** Shared backend types (docs/api-contract.md §1). Keep in sync with the contract. */

export type Role = 'user' | 'admin';
export type ESignStatus = 'none' | 'pending' | 'signed';
export type AccountStatus = 'active' | 'pending_deletion' | 'deleted';
export type Provider = 'email' | 'google';
export type Duration = 'monthly' | 'quarterly' | 'halfYearly' | 'yearly';

/** Returned by login / verify-otp / google / delete-account/cancel. */
export interface AuthResponse {
  id: string;
  email: string;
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
  email: string;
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
