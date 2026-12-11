import { summaryFromParams, summaryToParams } from './savedSummary';

it('round-trips the finish summary through route params', () => {
  const q = summaryToParams({ segments: 3, totalMs: 61000.4, bytes: 2048, failed: 1 });
  const params = Object.fromEntries(new URLSearchParams(q));
  expect(summaryFromParams(params)).toEqual({
    segments: 3,
    totalMs: 61000,
    bytes: 2048,
    failed: 1,
  });
  expect(summaryFromParams({})).toBeNull();
});
