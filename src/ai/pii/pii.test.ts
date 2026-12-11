import { isValidTckn, luhn, maskPii } from './index';

describe('pii', () => {
  it('validates TCKN checksum', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(isValidTckn('10000000147')).toBe(false);
    expect(isValidTckn('01234567890')).toBe(false);
    expect(isValidTckn('1234')).toBe(false);
  });
  it('masks valid TCKN but not arbitrary 11-digit numbers', () => {
    expect(maskPii('TC 10000000146 dir').text).toBe('TC [TC-KİMLİK] dir');
    expect(maskPii('sipariş 12345678901 geldi').text).toBe('sipariş 12345678901 geldi');
  });
  it('masks phones', () => {
    const r = maskPii('Beni 0532 123 45 67 veya +90 (212) 555 12 34 numarasından ara');
    expect(r.text).toBe('Beni [TELEFON] veya [TELEFON] numarasından ara');
    expect(r.counts.phone).toBe(2);
  });
  it('masks email', () => {
    expect(maskPii('mail: ali.veli@firma.com.tr tamam').text).toBe('mail: [E-POSTA] tamam');
  });
  it('masks TR IBAN with and without spaces', () => {
    expect(maskPii('TR33 0006 1005 1978 6457 8413 26').text).toBe('[IBAN]');
    expect(maskPii('TR330006100519786457841326').text).toBe('[IBAN]');
  });
  it('masks Luhn-valid cards only', () => {
    expect(luhn('4111111111111111')).toBe(true);
    expect(maskPii('kart 4111 1111 1111 1111 son').text).toBe('kart [KART] son');
    expect(maskPii('kod 1234 5678 9012 3456').text).toBe('kod 1234 5678 9012 3456');
  });
  it('leaves ordinary numbers alone', () => {
    const s = 'Bütçe 250000 TL, 2026 hedefi, 12 kişi';
    expect(maskPii(s).text).toBe(s);
  });
});
