import type { FinalReport } from '@/ai/summarize/FinalReportBuilder';
import { planActions } from './actionPlan';
import {
  TEMPLATE_TYPES,
  buildMinutesDoc,
  parseActionLines,
  parseContent,
  renderMinutesHtml,
  renderMinutesText,
  serializeContent,
  templateLabels,
} from './templates';

const report: FinalReport = {
  summary: 'Bütçe konuşuldu <b>',
  decisions: ['Bütçe onaylandı'],
  actions: [
    { who: 'Ali', what: 'Rapor hazırla', due: '2026-12-20' },
    { who: 'Zeynep', what: 'Sunum yap', due: null },
  ],
  notes: ['Not 1'],
  sliceCount: 2,
};
const facts = (type: string) => ({
  title: 'Haftalık',
  type,
  whenText: '11.12.2026 10:00',
  placeText: 'Yüz yüze',
  agenda: 'Bütçe',
  participants: ['Ali Yılmaz', 'Zeynep Kaya'],
});

describe('templates', () => {
  it('has distinct labels for all 6 types and falls back for unknown', () => {
    expect(TEMPLATE_TYPES).toHaveLength(6);
    const discussion = new Set(TEMPLATE_TYPES.map((x) => templateLabels(x).discussion));
    expect(discussion.size).toBeGreaterThanOrEqual(5);
    expect(templateLabels('zzz')).toEqual(templateLabels('other'));
  });
  it('builds a doc from the report', () => {
    const d = buildMinutesDoc(facts('board'), report);
    expect(d.participants).toBe('Ali Yılmaz, Zeynep Kaya');
    expect(d.decisions).toBe('• Bütçe onaylandı');
    expect(d.actions).toBe('Ali | Rapor hazırla | 20.12.2026\nZeynep | Sunum yap | ');
    expect(d.discussion).toContain('Notlar:\n• Not 1');
    expect(d.nextStep).toContain('Rapor hazırla');
    expect(d.nextStep).toContain('20.12.2026');
  });
  it('builds an empty draft without a report', () => {
    const d = buildMinutesDoc({ ...facts('other'), participants: [] }, null);
    expect(d.decisions).toBe('');
    expect(d.actions).toBe('');
  });
  it('escapes HTML and renders the template labels', () => {
    const html = renderMinutesHtml(buildMinutesDoc(facts('board'), report));
    expect(html).toContain('Yönetim kurulu kararları');
    expect(html).toContain('&lt;b&gt;');
    expect(html).not.toContain('<b>');
    expect(html).toContain('<table>');
    expect(renderMinutesText(buildMinutesDoc(facts('sales'), report))).toContain(
      'Takip aksiyonları',
    );
  });
  it('parses action lines and round-trips content', () => {
    expect(parseActionLines('Ali | İş | 01.01.2027\nSadece iş')).toEqual([
      { who: 'Ali', what: 'İş', due: '01.01.2027' },
      { who: '', what: 'Sadece iş', due: '' },
    ]);
    const doc = buildMinutesDoc(facts('other'), report);
    expect(parseContent(serializeContent({ v: 1, doc, report }))?.doc).toEqual(doc);
    expect(parseContent('bozuk')).toBeNull();
  });
});

describe('planActions', () => {
  const ps = [
    { name: 'Ali Yılmaz', userId: 'u1' },
    { name: 'Zeynep Kaya', userId: null },
  ];
  it('assigns matched participants with a user id, keeps others in the title, parses dates', () => {
    const p = planActions(report.actions, ps, []);
    expect(p[0]).toMatchObject({ title: 'Rapor hazırla', ownerId: 'u1' });
    expect(p[0]!.due).toBe(new Date(2026, 11, 20, 12).getTime());
    expect(p[1]).toMatchObject({ title: 'Sunum yap — Zeynep Kaya', ownerId: null, due: null });
  });
  it('prevents duplicates against existing actions and within the list', () => {
    expect(planActions(report.actions, ps, ['rapor hazırla', 'Sunum yap — Zeynep Kaya'])).toEqual(
      [],
    );
    expect(planActions([...report.actions, ...report.actions], ps, [])).toHaveLength(2);
  });
});
