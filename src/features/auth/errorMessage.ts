import { t } from '@/i18n';

import { type AuthError } from './types';

export function authErrorMessage(e: AuthError | null): string | undefined {
  if (!e) return undefined;
  const m = t.auth.errors;
  switch (e.code) {
    case 'invalid_credentials':
      return m.invalidCredentials;
    case 'email_taken':
      return m.emailTaken;
    case 'invalid_invite':
      return m.inviteInvalid;
    default:
      return m.generic;
  }
}
