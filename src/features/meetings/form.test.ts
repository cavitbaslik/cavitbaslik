import {
  agendaLines,
  emptyMeetingForm,
  normalizeAgenda,
  resolveSchedule,
  toMeetingInput,
  validateMeetingForm,
  validateParticipant,
} from './form';

const NOW = new Date(2026, 11, 10, 14, 30).getTime();

describe('validateMeetingForm', () => {
  it('prefills one hour ahead and requires a title', () => {
    const f = emptyMeetingForm(NOW);
    expect(f.date).toBe('10.12.2026');
    expect(f.time).toBe('15:30');
    const r = validateMeetingForm(f);
    expect(r).toEqual({ ok: false, errors: { title: 'titleRequired' } });
  });
  it('accepts a valid form and returns the timestamp', () => {
    const r = validateMeetingForm({ ...emptyMeetingForm(NOW), title: ' Planlama ' });
    expect(r).toEqual({ ok: true, scheduledAt: new Date(2026, 11, 10, 15, 30).getTime() });
  });
  it('reports date/time errors', () => {
    expect(resolveSchedule('', '')).toEqual({ ok: true, value: null });
    expect(resolveSchedule('', '10:00')).toEqual({ ok: false, error: 'dateNeeded' });
    expect(resolveSchedule('99.99.2026', '10:00')).toEqual({ ok: false, error: 'dateInvalid' });
    expect(resolveSchedule('10.12.2026', '25:00')).toEqual({ ok: false, error: 'timeInvalid' });
    expect(resolveSchedule('10.12.2026', '')).toEqual({
      ok: true,
      value: new Date(2026, 11, 10, 9).getTime(),
    });
  });
});

describe('participants and agenda', () => {
  it('validates participant name and optional email', () => {
    expect(validateParticipant({ name: '', email: '' })).toBe('participantName');
    expect(validateParticipant({ name: 'Ali', email: 'x' })).toBe('participantEmail');
    expect(validateParticipant({ name: 'Ali', email: '' })).toBeNull();
    expect(validateParticipant({ name: 'Ali', email: 'ali@firma.com' })).toBeNull();
  });
  it('normalizes agenda lines', () => {
    expect(normalizeAgenda('  a \n\n b\r\n')).toBe('a\nb');
    expect(normalizeAgenda('  \n ')).toBeNull();
    expect(agendaLines('a\nb')).toEqual(['a', 'b']);
    expect(agendaLines(null)).toEqual([]);
  });
  it('maps form values to a repository input', () => {
    const v = { ...emptyMeetingForm(NOW), title: ' X ', project: ' ', agenda: 'a' };
    expect(toMeetingInput('o', 'u', v, 5)).toMatchObject({
      orgId: 'o',
      ownerId: 'u',
      title: 'X',
      project: null,
      agenda: 'a',
      scheduledAt: 5,
    });
  });
});
