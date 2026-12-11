// Report JSON shape shared by slice reports and the final report (keys are English, content is Turkish).
export interface ReportAction {
  who: string;
  what: string;
  /** ISO date YYYY-MM-DD, when stated. */
  due?: string | null;
}
export interface Report {
  summary: string;
  decisions: string[];
  actions: ReportAction[];
  notes: string[];
  /** Set when the summary step was skipped on purpose (no local engine). */
  skipped?: 'local_engine_unavailable';
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const isStr = (v: unknown): v is string => typeof v === 'string';
const strList = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every(isStr) ? v.map((s) => s.trim()).filter(Boolean) : null;

/** Strict validation of model output. Returns null when the shape is wrong. */
export function validateReport(raw: unknown): Report | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!isStr(r.summary)) return null;
  const decisions = strList(r.decisions);
  const notes = strList(r.notes);
  if (!decisions || !notes || !Array.isArray(r.actions)) return null;
  const actions: ReportAction[] = [];
  for (const a of r.actions) {
    if (a === null || typeof a !== 'object') return null;
    const o = a as Record<string, unknown>;
    if (!isStr(o.what) || !isStr(o.who)) return null;
    if (o.due !== undefined && o.due !== null && !isStr(o.due)) return null;
    const what = o.what.trim();
    if (!what) continue;
    const due = isStr(o.due) && ISO_DATE.test(o.due.trim()) ? o.due.trim() : null;
    actions.push({ who: o.who.trim(), what, due });
  }
  return { summary: r.summary.trim(), decisions, actions, notes };
}

/** Lenient reader for stored JSON (older/fake reports may hold plain-string actions). */
export function readStoredReport(json: string | null): Report | null {
  if (!json) return null;
  try {
    const r = JSON.parse(json) as Record<string, unknown> | null;
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    const list = (v: unknown) => (Array.isArray(v) ? v : []);
    const actions: ReportAction[] = [];
    for (const a of list(r.actions)) {
      if (isStr(a)) actions.push({ who: '', what: a });
      else if (a && typeof a === 'object') {
        const o = a as Record<string, unknown>;
        if (isStr(o.what) && o.what.trim())
          actions.push({
            who: isStr(o.who) ? o.who : '',
            what: o.what.trim(),
            due: isStr(o.due) && ISO_DATE.test(o.due) ? o.due : null,
          });
      }
    }
    return {
      summary: isStr(r.summary) ? r.summary : '',
      decisions: list(r.decisions).filter(isStr),
      actions,
      notes: list(r.notes).filter(isStr),
      ...(r.skipped === 'local_engine_unavailable' && { skipped: 'local_engine_unavailable' }),
    };
  } catch {
    return null;
  }
}

/** Gemini `responseSchema` (OpenAPI subset, upper-case types). */
export const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    decisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          who: { type: 'STRING' },
          what: { type: 'STRING' },
          due: { type: 'STRING', nullable: true },
        },
        required: ['who', 'what'],
      },
    },
    notes: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'decisions', 'actions', 'notes'],
} as const;
