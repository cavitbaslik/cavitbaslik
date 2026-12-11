import { GeminiSummarizer, GEMINI_ENDPOINT, buildContextNote } from './GeminiSummarizer';
import { FinalReportBuilder, mergeReports } from './FinalReportBuilder';
import { SummarizeError } from './errors';
import { getGeminiKey, maskKey, setGeminiKey } from './secrets';
import { validateReport, readStoredReport, type Report } from './schema';

const GOOD = {
  summary: 'Bütçe konuşuldu.',
  decisions: ['Bütçe onaylandı'],
  actions: [{ who: 'Ali', what: 'Raporu hazırla', due: '2026-12-20' }],
  notes: [],
};
const reply = (obj: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }),
    text: async () => '',
  }) as unknown as Response;
const rawReply = (text: string) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
    text: async () => '',
  }) as unknown as Response;
const status = (code: number, body = '') =>
  ({
    ok: false,
    status: code,
    json: async () => ({}),
    text: async () => body,
  }) as unknown as Response;

const input = {
  segmentId: 's',
  meetingId: 'm',
  idx: 0,
  transcript: [{ startMs: 0, endMs: 1000, text: 'Beni 0532 123 45 67 den ara, TC 10000000146' }],
};
const mkSummarizer = (fetchFn: jest.Mock, extra = {}) =>
  new GeminiSummarizer({
    getApiKey: () => 'SECRET-KEY-123',
    fetch: fetchFn as never,
    sleep: async () => undefined,
    ...extra,
  });

describe('validateReport', () => {
  it('accepts a valid report and normalises dates', () => {
    expect(validateReport(GOOD)?.actions[0]).toEqual({
      who: 'Ali',
      what: 'Raporu hazırla',
      due: '2026-12-20',
    });
    expect(
      validateReport({ ...GOOD, actions: [{ who: '', what: 'x', due: 'yarın' }] })?.actions[0]?.due,
    ).toBeNull();
  });
  it('rejects wrong shapes', () => {
    expect(validateReport(null)).toBeNull();
    expect(validateReport({ ...GOOD, summary: 5 })).toBeNull();
    expect(validateReport({ ...GOOD, decisions: [1] })).toBeNull();
    expect(validateReport({ ...GOOD, actions: ['x'] })).toBeNull();
    expect(validateReport({ summary: 'x' })).toBeNull();
  });
  it('reads legacy string actions leniently', () => {
    expect(readStoredReport('{"summary":"s","actions":["a"]}')?.actions).toEqual([
      { who: '', what: 'a' },
    ]);
  });
});

describe('GeminiSummarizer', () => {
  it('succeeds, sends only masked text and the key only in a header', async () => {
    const f = jest.fn(async () => reply(GOOD));
    const r = await mkSummarizer(f).summarize(input);
    expect(r).toMatchObject({ summary: 'Bütçe konuşuldu.' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GEMINI_ENDPOINT);
    expect(url).not.toContain('SECRET');
    const body = String(init.body);
    expect(body).not.toContain('0532');
    expect(body).not.toContain('10000000146');
    expect(body).toContain('[TELEFON]');
    expect(body).toContain('[TC-KİMLİK]');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('SECRET-KEY-123');
    expect(JSON.parse(body).generationConfig.responseMimeType).toBe('application/json');
  });
  it('re-asks once on malformed JSON, then succeeds', async () => {
    const f = jest
      .fn()
      .mockResolvedValueOnce(rawReply('{bozuk'))
      .mockResolvedValueOnce(reply(GOOD));
    await expect(mkSummarizer(f).summarize(input)).resolves.toMatchObject({
      summary: GOOD.summary,
    });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('fails with bad_output after the single re-ask', async () => {
    const f = jest.fn(async () => rawReply('{bozuk'));
    await expect(mkSummarizer(f).summarize(input)).rejects.toMatchObject({ kind: 'bad_output' });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('maps 429 to a deferred Turkish quota error', async () => {
    const f = jest.fn(async () => status(429));
    const e = await mkSummarizer(f)
      .summarize(input)
      .catch((x: unknown) => x);
    expect(e).toBeInstanceOf(SummarizeError);
    expect((e as SummarizeError).deferred).toBe(true);
    expect((e as SummarizeError).message).toMatch(/kota/);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('maps 401 and 400 API-key errors to auth', async () => {
    await expect(
      mkSummarizer(jest.fn(async () => status(401))).summarize(input),
    ).rejects.toMatchObject({ kind: 'auth' });
    await expect(
      mkSummarizer(jest.fn(async () => status(400, 'API key not valid'))).summarize(input),
    ).rejects.toMatchObject({ kind: 'auth' });
  });
  it('times out (aborts) and retries once, error is not deferred', async () => {
    const f = jest.fn(
      (_u: string, init: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init.signal!.addEventListener('abort', () =>
            rej(Object.assign(new Error('x'), { name: 'AbortError' })),
          );
        }),
    );
    const e = await mkSummarizer(f, { timeoutMs: 10 })
      .summarize(input)
      .catch((x: unknown) => x);
    expect((e as SummarizeError).kind).toBe('timeout');
    expect((e as SummarizeError).deferred).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('treats network failure as offline (deferred) and a missing key as no_key', async () => {
    const off = await mkSummarizer(
      jest.fn(async () => Promise.reject(new TypeError('Network request failed'))),
    )
      .summarize(input)
      .catch((x: unknown) => x);
    expect(off).toMatchObject({
      kind: 'offline',
      deferred: true,
      message: 'İnternet yok, bağlanınca işlenecek',
    });
    const nokey = new GeminiSummarizer({ getApiKey: () => null, fetch: jest.fn() as never });
    await expect(nokey.summarize(input)).rejects.toMatchObject({ kind: 'no_key', deferred: true });
  });
  it('never puts the key into error messages', async () => {
    const e = await mkSummarizer(jest.fn(async () => status(500)))
      .summarize(input)
      .catch((x: unknown) => x);
    expect(String((e as Error).message)).not.toContain('SECRET');
  });
  it('includes a short context note from the previous slice', async () => {
    const f = jest.fn(async () => reply(GOOD));
    await mkSummarizer(f, { getContext: async () => 'Önceki özet' }).summarize({
      ...input,
      idx: 1,
    });
    expect(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain(
      'Önceki özet',
    );
    expect(buildContextNote({ summary: 'a'.repeat(2000) })!.length).toBeLessThanOrEqual(900);
  });
});

const r = (over: Partial<Report>): Report => ({
  summary: '',
  decisions: [],
  actions: [],
  notes: [],
  ...over,
});

describe('FinalReportBuilder', () => {
  it('dedupes decisions/actions; later slice wins and keeps earlier owner/date', () => {
    const merged = mergeReports([
      r({
        summary: 'A',
        decisions: ['Bütçe onaylandı'],
        actions: [{ who: 'Ali', what: 'Rapor hazırla.', due: '2026-12-20' }],
      }),
      r({
        summary: 'B',
        decisions: ['bütçe onaylandı'],
        actions: [
          { who: '', what: 'rapor hazırla', due: null },
          { who: 'Ayşe', what: 'Sunum yap' },
        ],
      }),
    ]);
    expect(merged.summary).toBe('A\n\nB');
    expect(merged.decisions).toEqual(['bütçe onaylandı']);
    expect(merged.actions).toEqual([
      { who: 'Ali', what: 'rapor hazırla', due: '2026-12-20' },
      { who: 'Ayşe', what: 'Sunum yap', due: null },
    ]);
  });
  it('uses the reducer for the narrative and falls back when it fails', async () => {
    const reports = [r({ summary: 'A', decisions: ['x'] }), r({ summary: 'B', decisions: ['y'] })];
    const ok = await new FinalReportBuilder({
      reduce: async () => r({ summary: 'Birleşik', decisions: ['y'] }),
    }).build(reports);
    expect(ok.summary).toBe('Birleşik');
    expect(ok.decisions).toEqual(['y']);
    expect(ok.degraded).toBeUndefined();
    const bad = await new FinalReportBuilder({
      reduce: async () => {
        throw new SummarizeError('offline');
      },
    }).build(reports);
    expect(bad.degraded).toBe(true);
    expect(bad.decisions).toEqual(['x', 'y']);
  });
  it('does not call the reducer for a single slice or none', async () => {
    const reduce = jest.fn();
    const b = new FinalReportBuilder({ reduce });
    expect((await b.build([r({ summary: 'tek' })])).summary).toBe('tek');
    expect((await b.build([])).sliceCount).toBe(0);
    expect(reduce).not.toHaveBeenCalled();
  });
});

describe('secrets', () => {
  it('stores, reads, clears and masks the key', () => {
    let text: string | null = null;
    const fs = { read: () => text, write: (s: string) => void (text = s) };
    expect(getGeminiKey(fs)).toBeNull();
    expect(setGeminiKey(fs, ' AIzaSyABCDEFGH1234 ')).toBe(true);
    expect(getGeminiKey(fs)).toBe('AIzaSyABCDEFGH1234');
    expect(maskKey('AIzaSyABCDEFGH1234')).toBe('AIza••••••••1234');
    setGeminiKey(fs, null);
    expect(getGeminiKey(fs)).toBeNull();
  });
});
