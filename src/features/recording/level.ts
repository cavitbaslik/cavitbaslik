/** Maps metering dBFS (-160..0) to 0..1 for the level meter (-60 dB = silence floor). */
export function normalizeLevel(db: number | undefined, floorDb = -60): number {
  if (db === undefined || Number.isNaN(db)) return 0;
  return Math.min(1, Math.max(0, (db - floorDb) / -floorDb));
}

/** Appends to a fixed-size history window. */
export function pushLevel(history: readonly number[], value: number, max = 32): number[] {
  const next = [...history, value];
  return next.length > max ? next.slice(next.length - max) : next;
}
