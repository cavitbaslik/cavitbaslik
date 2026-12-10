import { dueState, daysOverdue, toggleStatus, validateActionTitle } from './logic';

const NOW = new Date(2026, 11, 10, 12).getTime();
const DAY = 86_400_000;

describe('actions logic', () => {
  it('classifies due state', () => {
    expect(dueState({ due: null, status: 'open' }, NOW)).toBe('none');
    expect(dueState({ due: NOW - 1, status: 'open' }, NOW)).toBe('overdue');
    expect(dueState({ due: NOW + DAY, status: 'in_progress' }, NOW)).toBe('soon');
    expect(dueState({ due: NOW + 10 * DAY, status: 'open' }, NOW)).toBe('later');
    expect(dueState({ due: NOW - DAY, status: 'done' }, NOW)).toBe('later');
  });
  it('counts overdue days by calendar day', () => {
    expect(daysOverdue(NOW - 2 * DAY, NOW)).toBe(2);
    expect(daysOverdue(NOW - 1000, NOW)).toBe(0);
    expect(daysOverdue(NOW + DAY, NOW)).toBe(0);
  });
  it('toggles and validates', () => {
    expect(toggleStatus('open')).toBe('done');
    expect(toggleStatus('in_progress')).toBe('done');
    expect(toggleStatus('done')).toBe('open');
    expect(validateActionTitle('  ')).toBe(false);
    expect(validateActionTitle('x')).toBe(true);
  });
});
