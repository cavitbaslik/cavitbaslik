export interface FinishSummary {
  segments: number;
  totalMs: number;
  bytes: number;
  /** Segments that could not be moved/registered (audio may still be on disk). */
  failed: number;
}

/** Route params <-> summary (the record screen hands the result to the meeting detail). */
export function summaryToParams(s: FinishSummary): string {
  return `saved=1&n=${s.segments}&ms=${Math.round(s.totalMs)}&bytes=${Math.round(s.bytes)}&failed=${s.failed}`;
}

export function summaryFromParams(
  p: Record<string, string | string[] | undefined>,
): FinishSummary | null {
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]![0] : (p[k] as string | undefined));
  if (one('saved') !== '1') return null;
  const num = (k: string) => {
    const v = Number(one(k));
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };
  return { segments: num('n'), totalMs: num('ms'), bytes: num('bytes'), failed: num('failed') };
}
