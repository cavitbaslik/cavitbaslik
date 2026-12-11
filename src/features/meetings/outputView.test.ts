import { buildReports, buildSummary, buildTranscript } from './outputView';

describe('outputView', () => {
  it('offsets transcript chunks by segment start and orders by idx', () => {
    const lines = buildTranscript([
      { idx: 1, start_ms: 300000, transcript_json: JSON.stringify([{ startMs: 1000, text: 'b' }]) },
      { idx: 0, start_ms: 0, transcript_json: JSON.stringify([{ startMs: 5, text: 'a' }]) },
      { idx: 2, start_ms: 600000, transcript_json: 'not json' },
    ]);
    expect(lines.map((l) => [l.atMs, l.text])).toEqual([
      [5, 'a'],
      [301000, 'b'],
    ]);
  });
  it('builds reports and summary, skipping missing/invalid ones', () => {
    const reports = buildReports([
      { idx: 1, report_json: JSON.stringify({ summary: 'iki', decisions: ['d'] }) },
      { idx: 0, report_json: JSON.stringify({ summary: 'bir' }) },
      { idx: 2, report_json: null },
    ]);
    expect(reports.map((r) => r.summary)).toEqual(['bir', 'iki']);
    expect(reports[1].decisions).toEqual(['d']);
    expect(buildSummary(reports)).toBe('bir\n\niki');
  });
});
