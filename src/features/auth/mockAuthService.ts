import { AuthError, type AuthService, type User } from './types';
import { normalizeInviteCode } from './validation';

const delay = (ms = 400) => new Promise<void>((r) => setTimeout(r, ms));

/** In-memory fake. Demo: admin@moment.app / password1 (admin); invite code MOMENT01. */
export function createMockAuthService(): AuthService {
  const accounts = new Map<string, { password: string; user: User }>([
    [
      'admin@moment.app',
      {
        password: 'password1',
        user: { id: 'u-admin', email: 'admin@moment.app', name: 'Test Yöneticisi', role: 'admin' },
      },
    ],
  ]);
  let current: User | null = null;
  let seq = 0;

  const create = (name: string, email: string, password: string, role: User['role']) => {
    const key = email.trim().toLowerCase();
    if (accounts.has(key)) throw new AuthError('email_taken');
    const user: User = { id: `u-${++seq}`, email: key, name: name.trim(), role };
    accounts.set(key, { password, user });
    current = user;
    return user;
  };

  return {
    async signIn(email, password) {
      await delay();
      const acc = accounts.get(email.trim().toLowerCase());
      if (!acc || acc.password !== password) throw new AuthError('invalid_credentials');
      current = acc.user;
      return acc.user;
    },
    async signUp(name, email, password) {
      await delay();
      return create(name, email, password, 'admin');
    },
    async joinWithInviteCode(code, name, email, password) {
      await delay();
      if (normalizeInviteCode(code) !== 'MOMENT01') throw new AuthError('invalid_invite');
      return create(name, email, password, 'member');
    },
    async requestPasswordReset() {
      await delay();
    },
    async signOut() {
      current = null;
    },
    async currentUser() {
      return current;
    },
  };
}
