import { formatBadge, initials, notificationCount } from './headerLogic';

it('sums pending approvals and overdue actions', () => {
  expect(notificationCount({ pendingApproval: 2, overdueActions: 3 })).toBe(5);
  expect(notificationCount({ pendingApproval: 2 })).toBe(2);
  expect(notificationCount(null)).toBe(0);
  expect(notificationCount({ pendingApproval: -4, overdueActions: 1 })).toBe(0);
});

it('caps the badge text', () => {
  expect(formatBadge(7)).toBe('7');
  expect(formatBadge(120)).toBe('99+');
});

it('extracts initials', () => {
  expect(initials('Ayşe Yılmaz')).toBe('AY');
  expect(initials('  ali  veli  can ')).toBe('AC');
  expect(initials('ışık')).toBe('I');
  expect(initials('')).toBe('');
  expect(initials(undefined)).toBe('');
});
