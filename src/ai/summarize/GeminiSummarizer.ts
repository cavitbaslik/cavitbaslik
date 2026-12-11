// Gemini REST (v1beta generateContent). TEMPORARY dev path: the user's own key, sent from the device.
// Only MASKED TEXT is sent; audio never leaves the device. The key goes in a header, never in the URL,
// and is never logged or included in error messages.
import { maskPii } from '../pii';
import type { SegmentReport, SummarizeInput, Summarizer } from '../pipeline/types';
import { SummarizeError } from './errors';
import { GEMINI_RESPONSE_SCHEMA, validateReport, type Report } from './schema';

export const GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/** ~300 tokens of Turkish text. */
export const CONTEXT_NOTE_MAX_CHARS = 900;

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface GeminiDeps {
  getApiKey: () => string | null;
  fetch?: FetchLike;
  timeoutMs?: number;
  /** Extra network attempts for timeouts / 5xx (default 1 retry). */
  networkRetries?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Context note from the previous slice (already short). */
  getContext?: (meetingId: string, idx: number) => Promise<string | null>;
}

const SYSTEM_SLICE =
  'Sen bir toplantı asistanısın. Verilen toplantı transkript dilimini Türkçe olarak özetle. ' +
  'Yalnızca transkriptte geçenleri yaz, uydurma. Kişi adları ve KİŞİSEL VERİ yer tutucuları ([TELEFON] vb.) aynen kalsın. ' +
  'Çıktı JSON: summary (kısa paragraf), decisions (alınan kararlar), actions (who: sorumlu, what: yapılacak iş, due: biliniyorsa YYYY-MM-DD yoksa null), notes (önemli notlar).';

const SYSTEM_FINAL =
  'Sen bir toplantı asistanısın. Aşağıda bir toplantının dilim raporları sırayla verilmiştir. ' +
  'Bunları tek, tutarlı bir nihai rapora birleştir (Türkçe). Aynı kararları ve aksiyonları tekilleştir. ' +
  'Çelişki varsa SONRAKİ dilimdeki bilgi geçerlidir. Yeni bilgi ekleme. ' +
  'Çıktı JSON: summary, decisions, actions (who, what, due YYYY-MM-DD veya null), notes.';

/** Truncates a previous summary into a short context note. */
export function buildContextNote(prev: Pick<Report, 'summary'> | null): string | null {
  const s = prev?.summary.trim();
  if (!s) return null;
  return s.length <= CONTEXT_NOTE_MAX_CHARS ? s : `${s.slice(0, CONTEXT_NOTE_MAX_CHARS - 1)}…`;
}

function fmtTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  return `${mm}:${String(s % 60).padStart(2, '0')}`;
}

export class GeminiClient {
  constructor(private readonly deps: GeminiDeps) {}

  private get fetchFn(): FetchLike {
    return this.deps.fetch ?? ((u, i) => fetch(u, i));
  }

  /** One generateContent call; returns the first candidate text. Throws SummarizeError only. */
  async generate(body: unknown, timeoutOverrideMs?: number): Promise<string> {
    const key = this.deps.getApiKey()?.trim();
    if (!key) throw new SummarizeError('no_key');
    const retries = this.deps.networkRetries ?? 1;
    const sleep = this.deps.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
    let last: SummarizeError = new SummarizeError('server');
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await sleep(1000 * 2 ** (attempt - 1));
      try {
        return await this.once(key, body, timeoutOverrideMs ?? this.deps.timeoutMs ?? 60_000);
      } catch (e) {
        if (!(e instanceof SummarizeError)) throw e;
        last = e;
        if (e.kind !== 'timeout' && e.kind !== 'server') throw e; // only these are worth retrying here
      }
    }
    throw last;
  }

  private async once(key: string, body: unknown, timeoutMs: number): Promise<string> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await this.fetchFn(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
    } catch (e) {
      if (ctl.signal.aborted || (e as { name?: string })?.name === 'AbortError')
        throw new SummarizeError('timeout');
      throw new SummarizeError('offline');
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401 || res.status === 403) throw new SummarizeError('auth');
    if (res.status === 429) throw new SummarizeError('quota');
    if (res.status === 400) {
      // "API key not valid" comes back as 400; distinguish without echoing the body.
      const txt = await res.text().catch(() => '');
      throw new SummarizeError(/API[_ ]KEY/i.test(txt) ? 'auth' : 'bad_output');
    }
    if (res.status >= 500) throw new SummarizeError('server');
    if (!res.ok) throw new SummarizeError('server');
    let data: {
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    try {
      data = (await res.json()) as typeof data;
    } catch {
      throw new SummarizeError('bad_output');
    }
    if (data.promptFeedback?.blockReason) throw new SummarizeError('blocked');
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
    if (!text) throw new SummarizeError('bad_output');
    return text;
  }

  /** Asks for schema-bound JSON; one re-ask when the output is malformed. */
  async generateReport(system: string, user: string): Promise<Report> {
    const call = (extra: string) =>
      this.generate({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user + extra }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
      });
    const parse = (text: string): Report | null => {
      try {
        return validateReport(JSON.parse(text));
      } catch {
        return null;
      }
    };
    let report = parse(await call(''));
    if (!report) {
      report = parse(
        await call(
          '\n\nÖnceki yanıt geçersiz JSON idi. Yalnızca şemaya uygun tek bir JSON nesnesi döndür.',
        ),
      );
    }
    if (!report) throw new SummarizeError('bad_output');
    return report;
  }

  /** Short probe for the settings screen. */
  async ping(): Promise<void> {
    await this.generate(
      {
        contents: [{ role: 'user', parts: [{ text: 'Sadece "ok" yaz.' }] }],
        generationConfig: { maxOutputTokens: 16 },
      },
      15_000,
    );
  }
}

export class GeminiSummarizer implements Summarizer {
  readonly client: GeminiClient;
  constructor(private readonly deps: GeminiDeps) {
    this.client = new GeminiClient(deps);
  }

  async summarize(input: SummarizeInput): Promise<SegmentReport> {
    const raw = input.transcript.map((c) => `[${fmtTime(c.startMs)}] ${c.text}`).join('\n');
    if (!raw.trim()) return { summary: '', decisions: [], actions: [], notes: [] };
    // PII is masked BEFORE building the request; nothing unmasked goes past this line.
    const masked = maskPii(raw).text;
    const ctx = await this.deps.getContext?.(input.meetingId, input.idx).catch(() => null);
    const maskedCtx = ctx ? maskPii(ctx).text : null;
    const user =
      (maskedCtx ? `Önceki dilimden bağlam notu:\n${maskedCtx}\n\n` : '') +
      `Transkript dilimi ${input.idx + 1}:\n${masked}`;
    return { ...(await this.client.generateReport(SYSTEM_SLICE, user)) };
  }

  /** Map-reduce "reduce" step: merges slice reports (already masked at slice time) into one. */
  async reduce(reports: Report[]): Promise<Report> {
    const body = reports
      .map(
        (r, i) =>
          `### Dilim ${i + 1}\n${
            maskPii(
              JSON.stringify({
                summary: r.summary,
                decisions: r.decisions,
                actions: r.actions,
                notes: r.notes,
              }),
            ).text
          }`,
      )
      .join('\n\n');
    return this.client.generateReport(SYSTEM_FINAL, body);
  }
}
