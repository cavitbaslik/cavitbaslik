// Map-reduce "reduce" step. Pure merge/dedupe logic + an injected reducer (Gemini) for the narrative.
import type { Report, ReportAction } from './schema';

export interface FinalReport extends Report {
  /** True when the reducer was unavailable and the summary is a plain join of slice summaries. */
  degraded?: boolean;
  sliceCount: number;
}

export interface Reducer {
  reduce(reports: Report[]): Promise<Report>;
}

export const norm = (s: string): string =>
  s
    .toLocaleLowerCase('tr-TR')
    .replace(/[.,;:!?'"()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Dedupes by normalised text; a later duplicate replaces the earlier one (later slice wins). */
function uniqueLater(items: string[]): string[] {
  const map = new Map<string, string>();
  for (const it of items) {
    const k = norm(it);
    if (!k) continue;
    map.delete(k); // keep order of last occurrence
    map.set(k, it.trim());
  }
  return [...map.values()];
}

function mergeActions(lists: ReportAction[][]): ReportAction[] {
  const map = new Map<string, ReportAction>();
  for (const a of lists.flat()) {
    const k = norm(a.what);
    if (!k) continue;
    const prev = map.get(k);
    // Later slice wins, but never lose an owner/date the earlier one had.
    map.set(k, {
      what: a.what.trim(),
      who: a.who.trim() || prev?.who || '',
      due: a.due ?? prev?.due ?? null,
    });
  }
  return [...map.values()];
}

/** Deterministic merge of slice reports (order = slice order). */
export function mergeReports(reports: Report[]): FinalReport {
  return {
    summary: reports
      .map((r) => r.summary.trim())
      .filter(Boolean)
      .join('\n\n'),
    decisions: uniqueLater(reports.flatMap((r) => r.decisions)),
    actions: mergeActions(reports.map((r) => r.actions)),
    notes: uniqueLater(reports.flatMap((r) => r.notes)),
    sliceCount: reports.length,
  };
}

export class FinalReportBuilder {
  constructor(private readonly reducer?: Reducer) {}

  /** `reports` must be in slice order and exclude skipped/empty ones. */
  async build(reports: Report[]): Promise<FinalReport> {
    const merged = mergeReports(reports);
    if (reports.length === 0) return merged;
    // A single slice needs no narrative merge; just return it.
    if (reports.length === 1 || !this.reducer) return merged;
    try {
      const r = await this.reducer.reduce(reports);
      // The model resolves contradictions (later slice wins); an empty list falls back to the merge.
      const pick = <T>(fromModel: T[], fromMerge: T[]) =>
        fromModel.length ? fromModel : fromMerge;
      return {
        ...merged,
        summary: r.summary.trim() || merged.summary,
        decisions: pick(uniqueLater(r.decisions), merged.decisions),
        actions: pick(mergeActions([r.actions]), merged.actions),
        notes: pick(uniqueLater(r.notes), merged.notes),
      };
    } catch {
      return { ...merged, degraded: true };
    }
  }
}
