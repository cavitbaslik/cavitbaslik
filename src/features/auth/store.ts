import { create } from 'zustand';

import { createMockAuthService } from './mockAuthService';
import { AuthError, type AuthService, type User } from './types';

// TODO(Faz 4): swap for the Supabase service and persist the session in expo-secure-store.
export const authService: AuthService = createMockAuthService();

interface AuthState {
  user: User | null;
  busy: boolean;
  error: AuthError | null;
  run: (action: () => Promise<User | void>) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  joinWithInviteCode: (
    code: string,
    name: string,
    email: string,
    password: string,
  ) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, // in-memory only
  busy: false,
  error: null,
  async run(action) {
    set({ busy: true, error: null });
    try {
      const result = await action();
      set(result ? { user: result, busy: false } : { busy: false });
      return true;
    } catch (e) {
      set({ busy: false, error: e instanceof AuthError ? e : new AuthError('unknown') });
      return false;
    }
  },
  signIn: (email, password) => get().run(() => authService.signIn(email, password)),
  signUp: (name, email, password) => get().run(() => authService.signUp(name, email, password)),
  joinWithInviteCode: (code, name, email, password) =>
    get().run(() => authService.joinWithInviteCode(code, name, email, password)),
  requestPasswordReset: (email) => get().run(() => authService.requestPasswordReset(email)),
  async signOut() {
    await authService.signOut();
    set({ user: null, error: null });
  },
  clearError: () => set({ error: null }),
}));

export const selectIsSignedIn = (s: AuthState) => s.user !== null;
