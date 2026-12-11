import {
  agendaLines,
  emptyMeetingForm,
  applyPicked,
  normalizeAgenda,
  pickerValue,
  resolveSchedule,
  toMeetingInput,
  validateMeetingForm,
  validateParticipant,
} from './form';

const NOW = new Date(2026, 11, 10, 14, 30).getTime();

describe('validateMeetingForm', () => {
  it('prefills now and requires a title', () => {
    const f = emptyMeetingForm(NOW);
    expect(f.date).toBe('10.12.2026');
    expect(f.time).toBe('14:30');
    const r = validateMeetingForm(f);
    expect(r).toEqual({ ok: false, errors: { title: 'titleRequired' } });
  });
  it('accepts a valid form and returns the timestamp', () => {
    const r = validateMeetingForm({ ...emptyMeetingForm(NOW), title: ' Planlama ' });
    expect(r).toEqual({ ok: true, scheduledAt: new Date(2026, 11, 10, 14, 30).getTime() });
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

describe('picker helpers', () => {
  it('uses typed values, else now, for the picker', () => {
    expect(pickerValue('11.12.2026', '08:15', NOW)).toEqual(new Date(2026, 11, 11, 8, 15));
    expect(pickerValue('', '', NOW)).toEqual(new Date(2026, 11, 10, 14, 30));
    expect(pickerValue('bad', '10:00', NOW)).toEqual(new Date(2026, 11, 10, 10, 0));
    expect(pickerValue('11.12.2026', '', NOW)).toEqual(new Date(2026, 11, 11, 9, 0));
  });
  it('applies a picked date/time keeping the other field', () => {
    const d = new Date(2026, 0, 5, 7, 5);
    expect(applyPicked('date', d, { date: '', time: '' })).toEqual({
      date: '05.01.2026',
      time: '07:05',
    });
    expect(applyPicked('date', d, { date: '', time: '10:00' }).time).toBe('10:00');
    expect(applyPicked('time', d, { date: '01.02.2026', time: '' })).toEqual({
      date: '01.02.2026',
      time: '07:05',
    });
  });
});
