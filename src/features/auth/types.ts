export type UserRole = 'admin' | 'member';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export type AuthErrorCode = 'invalid_credentials' | 'email_taken' | 'invalid_invite' | 'unknown';

export class AuthError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

/** Stable contract; the mock below is replaced by a Supabase implementation later. */
export interface AuthService {
  signIn(email: string, password: string): Promise<User>;
  signUp(name: string, email: string, password: string): Promise<User>;
  joinWithInviteCode(code: string, name: string, email: string, password: string): Promise<User>;
  requestPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
  currentUser(): Promise<User | null>;
}
