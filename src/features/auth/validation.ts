export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function isValidName(name: string): boolean {
  return name.trim().length > 0;
}

/** Invite codes: 6-12 letters/digits, case-insensitive; dashes and spaces ignored. */
export function normalizeInviteCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidInviteCode(code: string): boolean {
  return /^[A-Z0-9]{6,12}$/.test(normalizeInviteCode(code));
}
