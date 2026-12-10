import { useState } from 'react';

/** Timestamp captured at mount (stable across renders; keeps render pure). */
export function useNow(): number {
  const [now] = useState(() => Date.now());
  return now;
}
