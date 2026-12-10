import { useAuthStore } from './store';

beforeEach(() => useAuthStore.setState({ user: null, error: null, busy: false }));

it('signs in with demo account and out again', async () => {
  expect(await useAuthStore.getState().signIn('admin@moment.app', 'password1')).toBe(true);
  expect(useAuthStore.getState().user?.role).toBe('admin');
  await useAuthStore.getState().signOut();
  expect(useAuthStore.getState().user).toBeNull();
});

it('rejects wrong password and bad invite code', async () => {
  expect(await useAuthStore.getState().signIn('admin@moment.app', 'nope')).toBe(false);
  expect(useAuthStore.getState().error?.code).toBe('invalid_credentials');
  const ok = await useAuthStore.getState().joinWithInviteCode('XXXXXX', 'A', 'a@b.co', 'password1');
  expect(ok).toBe(false);
  expect(useAuthStore.getState().error?.code).toBe('invalid_invite');
});

it('invite join creates a member', async () => {
  await useAuthStore.getState().joinWithInviteCode('moment-01', 'Ali', 'ali@b.co', 'password1');
  expect(useAuthStore.getState().user?.role).toBe('member');
});
