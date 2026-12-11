// Persistent error log: documentDirectory/logs/errors.log, circular (last ~200 KB).
// Never throws: logging must not be able to crash the app.
import { Directory, File, Paths } from 'expo-file-system';

export const MAX_LOG_CHARS = 200 * 1024;

export function describeError(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}\n${e.stack ?? ''}`.trim();
  try {
    return typeof e === 'string' ? e : JSON.stringify(e);
  } catch {
    return String(e);
  }
}

export function formatEntry(source: string, e: unknown, now = new Date()): string {
  return `[${now.toISOString()}] ${source}\n${describeError(e)}\n\n`;
}

/** Keeps the newest `max` characters, cutting at an entry boundary when possible. */
export function trimLog(text: string, max = MAX_LOG_CHARS): string {
  if (text.length <= max) return text;
  const tail = text.slice(text.length - max);
  const i = tail.indexOf('\n[');
  return i >= 0 ? tail.slice(i + 1) : tail;
}

function logFile(): File {
  const dir = new Directory(Paths.document, 'logs');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return new File(dir, 'errors.log');
}

export function readErrorLog(): string {
  try {
    const f = logFile();
    return f.exists ? f.textSync() : '';
  } catch {
    return '';
  }
}

export function logError(source: string, e: unknown): void {
  console.warn(`[${source}]`, e);
  try {
    const f = logFile();
    const prev = f.exists ? f.textSync() : '';
    if (!f.exists) f.create({ intermediates: true });
    f.writeSync(trimLog(prev + formatEntry(source, e)));
  } catch {
    // ignore: nothing else we can do
  }
}

export function clearErrorLog(): void {
  try {
    const f = logFile();
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

let installed = false;
/** Global JS error handler + unhandled promise rejection tracking. Call once at startup. */
export function installGlobalErrorHandlers(): void {
  if (installed) return;
  installed = true;
  try {
    const eu = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
    const prev = eu?.getGlobalHandler?.();
    eu?.setGlobalHandler?.((error, isFatal) => {
      logError(isFatal ? 'fatal' : 'error', error);
      prev?.(error, isFatal);
    });
  } catch {
    // ignore
  }
  try {
    // Hermes (release builds) exposes native promise rejection tracking.
    const h = (globalThis as { HermesInternal?: HermesLike }).HermesInternal;
    h?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id, e) => logError('unhandledRejection', e),
    });
  } catch {
    // ignore
  }
}

interface HermesLike {
  enablePromiseRejectionTracker?: (o: {
    allRejections: boolean;
    onUnhandled: (id: number, e: unknown) => void;
  }) => void;
}

interface ErrorUtilsLike {
  getGlobalHandler?: () => (e: unknown, fatal?: boolean) => void;
  setGlobalHandler?: (h: (e: unknown, fatal?: boolean) => void) => void;
}
