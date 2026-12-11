import { MODEL_MISSING, WhisperTranscriber, type WhisperContextLike } from './WhisperTranscriber';

const input = { segmentId: 's1', meetingId: 'm', idx: 0, audioPath: '/a.aac' };

function setup(
  over: { models?: { id: string; path: string }[]; segs?: unknown; fail?: boolean } = {},
) {
  const log: string[] = [];
  let active = 0;
  let maxActive = 0;
  const ctx: WhisperContextLike = {
    release: jest.fn(async () => void log.push('release')),
    transcribe: jest.fn(() => ({
      promise: (async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        if (over.fail) throw new Error('boom');
        return {
          segments: (over.segs as { text: string; t0: number; t1: number }[]) ?? [
            { text: ' Merhaba ', t0: 0, t1: 150 },
            { text: '  ', t0: 150, t1: 160 },
            { text: 'Dünya', t0: 150, t1: 300 },
          ],
        };
      })(),
    })),
  };
  const initContext = jest.fn(async () => ctx);
  const removeFile = jest.fn(async () => undefined);
  const t = new WhisperTranscriber({
    installedModels: () => over.models ?? [{ id: 'whisper-base-q5', path: '/m/base.bin' }],
    preferredModelId: () => 'whisper-base-q5',
    initContext,
    decodeToWav: async (a, w) => void log.push(`decode ${a}->${w}`),
    tempWavPath: (id) => `/tmp/${id}.wav`,
    removeFile,
    idleReleaseMs: 1000,
  });
  return { t, ctx, initContext, removeFile, log, maxActive: () => maxActive };
}

describe('WhisperTranscriber', () => {
  it('returns trimmed chunks with ms timestamps and cleans the temp wav', async () => {
    const s = setup();
    const out = await s.t.transcribe(input);
    expect(out).toEqual([
      { startMs: 0, endMs: 1500, text: 'Merhaba' },
      { startMs: 1500, endMs: 3000, text: 'Dünya' },
    ]);
    expect(s.ctx.transcribe).toHaveBeenCalledWith(
      '/tmp/s1.wav',
      expect.objectContaining({ language: 'tr' }),
    );
    expect(s.removeFile).toHaveBeenCalledWith('/tmp/s1.wav');
    await s.t.release();
  });

  it('throws MODEL_MISSING without loading anything', async () => {
    const s = setup({ models: [] });
    await expect(s.t.transcribe(input)).rejects.toThrow(MODEL_MISSING);
    expect(s.initContext).not.toHaveBeenCalled();
  });

  it('propagates engine errors, releases the context and removes the temp file', async () => {
    const s = setup({ fail: true });
    await expect(s.t.transcribe(input)).rejects.toThrow('boom');
    expect(s.ctx.release).toHaveBeenCalled();
    expect(s.removeFile).toHaveBeenCalled();
  });

  it('serializes concurrent calls and loads the model once', async () => {
    const s = setup();
    await Promise.all([s.t.transcribe(input), s.t.transcribe({ ...input, segmentId: 's2' })]);
    expect(s.maxActive()).toBe(1);
    expect(s.initContext).toHaveBeenCalledTimes(1);
    await s.t.release();
  });

  it('releases the model when idle', async () => {
    jest.useFakeTimers();
    try {
      const s = setup();
      const p = s.t.transcribe(input);
      await jest.advanceTimersByTimeAsync(10);
      await p;
      await jest.advanceTimersByTimeAsync(1100);
      expect(s.ctx.release).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
