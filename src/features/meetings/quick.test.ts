import { checkTeamName, quickMeetingTitle } from './quick';

it('builds the quick meeting title', () => {
  expect(quickMeetingTitle(new Date(2026, 11, 10, 14, 30).getTime())).toBe('Toplantı 10.12 14:30');
});

it('validates team names', () => {
  expect(checkTeamName('  ', [])).toEqual({ ok: false, error: 'teamName' });
  expect(checkTeamName(' Satış ', ['satış'])).toEqual({ ok: false, error: 'teamDuplicate' });
  expect(checkTeamName('Satış', ['Satış'], 'Satış')).toEqual({ ok: true, name: 'Satış' });
  expect(checkTeamName(' Ar-Ge ', ['Satış'])).toEqual({ ok: true, name: 'Ar-Ge' });
});
