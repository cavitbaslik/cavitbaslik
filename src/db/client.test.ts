import { getDb, setDb } from './client';

const mockOpen = jest.fn();
jest.mock('./expoDriver', () => ({ openExpoDriver: () => mockOpen() }));
jest.mock('./migrate', () => ({ runMigrations: jest.fn(async () => []) }));

it('opens a single connection when getDb is called concurrently', async () => {
  setDb(null);
  const fake = { tag: 'db' };
  mockOpen.mockImplementation(async () => {
    await new Promise((r) => setTimeout(r, 10));
    return fake;
  });
  const [a, b, c] = await Promise.all([getDb(), getDb(), getDb()]);
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(a).toBe(b);
  expect(b).toBe(c);
});
