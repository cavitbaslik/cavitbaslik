// Pure helpers that turn stored segment JSON into the "Çıktı" sections of the meeting detail.
import type { SegmentRow } from '@/db';

export interface TranscriptLine {
  atMs: number;
  speaker: string | null;
  text: string;
}

function parse<T>(json: string | null): T | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

/** Transcript of the whole meeting, ordered by time; chunk offsets are relative to their segment. */
export function buildTranscript(
  segments: Pick<SegmentRow, 'idx' | 'start_ms' | 'transcript_json'>[],
): TranscriptLine[] {
  const out: TranscriptLine[] = [];
  for (const s of [...segments].sort((a, b) => a.idx - b.idx)) {
    const chunks =
      parse<{ startMs?: number; text?: string; speaker?: string | null }[]>(s.transcript_json) ??
      [];
    for (const c of chunks) {
      if (c.text?.trim())
        out.push({ atMs: s.start_ms + (c.startMs ?? 0), speaker: c.speaker ?? null, text: c.text });
    }
  }
  return out;
}

export interface SegmentReportView {
  idx: number;
  summary: string;
  decisions: string[];
  actions: string[];
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))) : [];

const actionStrings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.map((x) => {
        if (typeof x === 'string') return x;
        const o = (x ?? {}) as { who?: unknown; what?: unknown; due?: unknown };
        const what = typeof o.what === 'string' ? o.what : JSON.stringify(x);
        const who = typeof o.who === 'string' && o.who ? `${o.who}: ` : '';
        return `${who}${what}${typeof o.due === 'string' && o.due ? ` (${o.due})` : ''}`;
      })
    : [];

export function buildReports(
  segments: Pick<SegmentRow, 'idx' | 'report_json'>[],
): SegmentReportView[] {
  const out: SegmentReportView[] = [];
  for (const s of [...segments].sort((a, b) => a.idx - b.idx)) {
    const r = parse<Record<string, unknown>>(s.report_json);
    if (!r) continue;
    out.push({
      idx: s.idx,
      summary: typeof r.summary === 'string' ? r.summary : '',
      decisions: strings(r.decisions),
      actions: actionStrings(r.actions),
    });
  }
  return out;
}

/** Overall summary = per-segment summaries joined; empty when no report exists yet. */
export function buildSummary(reports: SegmentReportView[]): string {
  return reports
    .map((r) => r.summary)
    .filter(Boolean)
    .join('\n\n');
}
