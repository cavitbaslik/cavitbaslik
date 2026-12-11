// Errors carry fixed Turkish messages only; never request/response bodies (the API key must not leak).
export type SummarizeErrorKind =
  'no_key' | 'offline' | 'auth' | 'quota' | 'timeout' | 'server' | 'bad_output' | 'blocked';

const MESSAGES: Record<SummarizeErrorKind, string> = {
  no_key: 'Gemini anahtarı girilmedi',
  offline: 'İnternet yok, bağlanınca işlenecek',
  auth: 'Gemini anahtarı geçersiz veya yetkisiz. Ayarlar > Gemini bölümünden kontrol edin.',
  quota: 'Gemini kotası doldu veya çok sık istek yapıldı. Daha sonra otomatik denenecek.',
  timeout: 'Gemini yanıt vermedi (zaman aşımı).',
  server: 'Gemini hizmeti şu an yanıt veremiyor.',
  bad_output: 'Gemini geçerli bir rapor üretemedi.',
  blocked: 'Gemini içeriği işlemeyi reddetti.',
};

/** `deferred` errors keep the segment waiting (no attempt counted) and are retried by resume(). */
const DEFERRED = new Set<SummarizeErrorKind>(['no_key', 'offline', 'auth', 'quota']);

export class SummarizeError extends Error {
  readonly deferred: boolean;
  constructor(readonly kind: SummarizeErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'SummarizeError';
    this.deferred = DEFERRED.has(kind);
  }
}

export const isDeferredError = (e: unknown): e is SummarizeError =>
  e instanceof SummarizeError && e.deferred;
