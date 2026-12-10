// Pure presentation helpers for the storage section of Settings.
import type { CleanupSuggestion } from '@/ai/storage/StorageBudget';

/** 0..1 fill ratio for the usage bar (clamped). */
export function usageFraction(totalBytes: number, limitBytes: number): number {
  if (limitBytes <= 0) return 1;
  return Math.min(1, Math.max(0, totalBytes / limitBytes));
}

/** "512 KB", "1,4 MB", "1,25 GB" with Turkish decimal comma. */
export function formatBytes(bytes: number): string {
  const b = Math.max(0, bytes);
  const dec = (n: number, d: number) => n.toFixed(d).replace('.', ',');
  if (b >= 1024 ** 3) return `${dec(b / 1024 ** 3, 2)} GB`;
  if (b >= 1024 ** 2) return `${dec(b / 1024 ** 2, 1)} MB`;
  return `${Math.round(b / 1024)} KB`;
}

export function totalReclaimable(items: CleanupSuggestion[]): number {
  return items.reduce((a, c) => a + c.bytes, 0);
}

/** Only audio can be deleted for now; models need a ModelManager instance. */
export const deletableSuggestions = (items: CleanupSuggestion[]) =>
  items.filter((i) => i.kind === 'audio');
