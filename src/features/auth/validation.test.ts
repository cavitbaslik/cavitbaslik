import {
  isValidEmail,
  isValidInviteCode,
  isValidName,
  isValidPassword,
  normalizeInviteCode,
} from './validation';

describe('auth validation', () => {
  it('validates email format', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail(' ada@firma.com.tr ')).toBe(true);
    expect(isValidEmail('ada@firma')).toBe(false);
    expect(isValidEmail('ada firma@x.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('requires password of at least 8 chars', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
  });

  it('requires a non-blank name', () => {
    expect(isValidName('  ')).toBe(false);
    expect(isValidName('Ada')).toBe(true);
  });

  it('normalizes and validates invite codes', () => {
    expect(normalizeInviteCode('ab12-cd 34')).toBe('AB12CD34');
    expect(isValidInviteCode('ab12-cd34')).toBe(true);
    expect(isValidInviteCode('abc')).toBe(false);
    expect(isValidInviteCode('abc!def12')).toBe(false);
  });
});
