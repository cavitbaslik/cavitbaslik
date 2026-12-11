// PII masking (regex). Runs BEFORE any text leaves the device. Pure, no dependencies.
export interface MaskResult {
  text: string;
  counts: Record<PiiKind, number>;
}
export type PiiKind = 'email' | 'iban' | 'card' | 'tckn' | 'phone';

const TAGS: Record<PiiKind, string> = {
  email: '[E-POSTA]',
  iban: '[IBAN]',
  card: '[KART]',
  tckn: '[TC-KİMLİK]',
  phone: '[TELEFON]',
};

/** Turkish national ID: 11 digits, first non-zero, with both check digits valid. */
export function isValidTckn(s: string): boolean {
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const d = s.split('').map(Number);
  const odd = d[0]! + d[2]! + d[4]! + d[6]! + d[8]!;
  const even = d[1]! + d[3]! + d[5]! + d[7]!;
  const c10 = (((odd * 7 - even) % 10) + 10) % 10;
  if (c10 !== d[9]) return false;
  const sum10 = d.slice(0, 10).reduce((a, b) => a + b, 0);
  return sum10 % 10 === d[10];
}

export function luhn(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const IBAN_TR = /\bTR\d{2}(?:[ ]?\d{4}){5}[ ]?\d{2}\b/gi;
const CARD = /\b\d{4}(?:[ -]?\d{4}){2}[ -]?\d{1,7}\b/g;
const DIGITS11 = /(?<![\d])\d{11}(?![\d])/g;
// +90 / 0090 / 0 prefix optional; mobile 5xx and landline [2-4]xx.
const PHONE =
  /(?<![\d+])(?:(?:\+|00)?90[ -]?)?\(?0?[2-5]\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?!\d)/g;

export function maskPii(input: string): MaskResult {
  const counts: Record<PiiKind, number> = { email: 0, iban: 0, card: 0, tckn: 0, phone: 0 };
  let text = input;
  const sub = (re: RegExp, kind: PiiKind, ok: (m: string) => boolean = () => true) => {
    text = text.replace(re, (m) => {
      if (!ok(m)) return m;
      counts[kind]++;
      return TAGS[kind];
    });
  };
  sub(EMAIL, 'email');
  sub(IBAN_TR, 'iban');
  sub(CARD, 'card', (m) => {
    const d = m.replace(/\D/g, '');
    return d.length >= 13 && d.length <= 19 && luhn(d);
  });
  sub(DIGITS11, 'tckn', isValidTckn);
  sub(PHONE, 'phone', (m) => m.replace(/\D/g, '').length >= 10);
  return { text, counts };
}
