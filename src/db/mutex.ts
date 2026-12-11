/** Promise-chain mutex: runs tasks one at a time in call order; a failing task never blocks the next. */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();
  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task, task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}

export const isBusyError = (e: unknown): boolean =>
  /database is locked|SQLITE_BUSY|SQLITE_LOCKED|code 5\b|code 6\b/i.test(
    e instanceof Error ? e.message : String(e),
  );

/** Retries fn on SQLITE_BUSY with a short linear back-off (bounded). */
export async function retryBusy<T>(fn: () => Promise<T>, attempts = 4, delayMs = 150): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts - 1 || !isBusyError(e)) throw e;
      await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
    }
  }
}
