// Minutes draft from the final report: pure functions (template per meeting type, HTML/text rendering).
import type { FinalReport } from '@/ai/summarize/FinalReportBuilder';
import { t } from '@/i18n';

export interface MinutesDoc {
  title: string;
  /** Meeting type key; selects the template labels. */
  type: string;
  when: string;
  participants: string;
  agenda: string;
  discussion: string;
  decisions: string;
  /** One action per line: "Kim | Ne | Tarih". */
  actions: string;
  nextStep: string;
}

export interface MinutesContent {
  v: 1;
  doc: MinutesDoc;
  report: FinalReport | null;
}

export interface TemplateLabels {
  discussion: string;
  decisions: string;
  actions: string;
  nextStep: string;
}

export interface MeetingFacts {
  title: string;
  type: string;
  /** Preformatted date/time text. */
  whenText: string;
  placeText: string;
  project?: string | null;
  agenda?: string | null;
  participants: string[];
}

export const TEMPLATE_TYPES = [
  'other',
  'rd_project',
  'scrum_daily',
  'board',
  'sales',
  'customer_support',
] as const;

export function templateLabels(type: string): TemplateLabels {
  const all = t.minutes.templates as Record<string, TemplateLabels>;
  return all[type] ?? all.other!;
}

const lines = (items: string[]) => items.map((s) => `• ${s}`).join('\n');

/** ISO date -> GG.AA.YYYY. Anything else is returned as-is. */
export function isoToTr(iso: string | null | undefined): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? `${m[3]}.${m[2]}.${m[1]}` : (iso ?? '');
}

export function parseTrDate(s: string): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim());
  if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(s.trim()) ? s.trim() : null;
  return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
}

export function buildMinutesDoc(facts: MeetingFacts, report: FinalReport | null): MinutesDoc {
  const r = report;
  const discussion = [
    r?.summary ?? '',
    r && r.notes.length ? `${t.minutes.notesLabel}:\n${lines(r.notes)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  const actions = (r?.actions ?? [])
    .map((a) => `${a.who || t.minutes.emptyValue} | ${a.what} | ${isoToTr(a.due)}`)
    .join('\n');
  const first = (r?.actions ?? []).find((a) => a.due) ?? r?.actions[0];
  return {
    title: facts.title,
    type: facts.type,
    when: [facts.whenText, facts.placeText].filter(Boolean).join(' · '),
    participants: facts.participants.length
      ? facts.participants.join(', ')
      : t.minutes.noParticipants,
    agenda: facts.agenda?.trim() ?? '',
    discussion,
    decisions: lines(r?.decisions ?? []),
    actions,
    nextStep: first
      ? t.minutes.nextStepAction(first.what, first.due ? isoToTr(first.due) : null)
      : '',
  };
}

export interface ActionLine {
  who: string;
  what: string;
  due: string;
}

export function parseActionLines(text: string): ActionLine[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [who = '', what = '', ...rest] = l.split('|').map((x) => x.trim());
      return what ? { who, what, due: rest.join('|') } : { who: '', what: who, due: '' };
    });
}

export function serializeContent(c: MinutesContent): string {
  return JSON.stringify(c);
}

export function parseContent(json: string | null): MinutesContent | null {
  if (!json) return null;
  try {
    const c = JSON.parse(json) as MinutesContent;
    return c && c.v === 1 && c.doc ? c : null;
  } catch {
    return null;
  }
}

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const para = (s: string) =>
  s
    .split('\n')
    .map((l) => escapeHtml(l))
    .join('<br/>');

/** Printable HTML (PDF source and .html export). Section order is the template's. */
export function renderMinutesHtml(doc: MinutesDoc): string {
  const L = templateLabels(doc.type);
  const F = t.minutes.fields;
  const section = (label: string, body: string) =>
    body.trim() ? `<h2>${escapeHtml(label)}</h2><p>${para(body)}</p>` : '';
  const rows = parseActionLines(doc.actions)
    .map(
      (a) =>
        `<tr><td>${escapeHtml(a.who)}</td><td>${escapeHtml(a.what)}</td><td>${escapeHtml(a.due)}</td></tr>`,
    )
    .join('');
  const table = rows
    ? `<h2>${escapeHtml(L.actions)}</h2><table><thead><tr><th>${t.minutes.actionTable.who}</th><th>${t.minutes.actionTable.what}</th><th>${t.minutes.actionTable.due}</th></tr></thead><tbody>${rows}</tbody></table>`
    : '';
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/><title>${escapeHtml(t.minutes.docTitle(doc.title))}</title>
<style>body{font-family:sans-serif;font-size:12pt;color:#111;padding:24px}h1{font-size:20pt;margin:0 0 4px}h2{font-size:13pt;margin:18px 0 4px;border-bottom:1px solid #ccc}p{margin:4px 0;line-height:1.4}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}th{background:#eee}</style></head><body>
<h1>${escapeHtml(t.minutes.docTitle(doc.title))}</h1>
<p>${para(doc.when)}</p>
${section(F.participants, doc.participants)}${section(F.agenda, doc.agenda)}${section(L.discussion, doc.discussion)}${section(L.decisions, doc.decisions)}${table}${section(L.nextStep, doc.nextStep)}
</body></html>`;
}

export function renderMinutesText(doc: MinutesDoc): string {
  const L = templateLabels(doc.type);
  const F = t.minutes.fields;
  const sec = (label: string, body: string) => (body.trim() ? `${label}\n${body.trim()}\n` : '');
  const acts = parseActionLines(doc.actions)
    .map((a) => `- ${a.who || t.minutes.emptyValue} | ${a.what} | ${a.due || t.minutes.emptyValue}`)
    .join('\n');
  return [
    `${t.minutes.docTitle(doc.title)}\n${doc.when}\n`,
    sec(F.participants, doc.participants),
    sec(F.agenda, doc.agenda),
    sec(L.discussion, doc.discussion),
    sec(L.decisions, doc.decisions),
    sec(L.actions, acts),
    sec(L.nextStep, doc.nextStep),
  ]
    .filter(Boolean)
    .join('\n');
}
