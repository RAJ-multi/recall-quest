export interface UserAuthProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  createdAt?: string;
  isEmailVerified: boolean;
  isGuest: boolean;
}

export type AuthStatus =
  | 'loading'          // Determining session or initializing
  | 'unauthenticated'  // Showing login / registration
  | 'authenticated'    // Main app active
  | 'awaiting_email'   // Account created, email verification needed
  | 'reset_password';  // Arrived via recovery link, prompt new password

export interface AuthContextValue {
  status: AuthStatus;
  user: UserAuthProfile | null;
  pendingVerificationEmail: string | null;
  isSupabaseConfigured: boolean;
  error: string | null;
  notice: string | null;
  clearError: () => void;
  clearNotice: () => void;

  // Actions
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ success: boolean; error?: string; needsEmailVerification?: boolean }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  resendVerificationEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
}
