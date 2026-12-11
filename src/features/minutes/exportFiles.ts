// Export + share minutes: PDF (expo-print), HTML and plain text, written to documentDirectory/exports/.
// DOCX is deferred (see docs/TASKS.md). Native modules are required lazily (cold start, jest).
import { Directory, File, Paths } from 'expo-file-system';

import { renderMinutesHtml, renderMinutesText, type MinutesDoc } from './templates';

export type ExportFormat = 'pdf' | 'html' | 'txt';

const MIME: Record<ExportFormat, string> = {
  pdf: 'application/pdf',
  html: 'text/html',
  txt: 'text/plain',
};

/** Safe, readable file base name: "Haftalik-Toplanti-2026-12-11". */
export function exportBaseName(title: string, now = new Date()): string {
  const slug = title
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${slug || 'tutanak'}-${now.toISOString().slice(0, 10)}`;
}

/** Writes the export and returns its file URI. */
export async function exportMinutes(doc: MinutesDoc, format: ExportFormat): Promise<string> {
  const dir = new Directory(Paths.document, 'exports');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `${exportBaseName(doc.title)}.${format}`);
  if (dest.exists) dest.delete();
  if (format === 'pdf') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Print = require('expo-print') as typeof import('expo-print');
    const { uri } = await Print.printToFileAsync({ html: renderMinutesHtml(doc) });
    new File(uri).move(dest);
  } else {
    dest.create({ intermediates: true });
    dest.writeSync(format === 'html' ? renderMinutesHtml(doc) : renderMinutesText(doc));
  }
  return dest.uri;
}

/** Opens the system share sheet (Android ACTION_SEND; no Google services needed). */
export async function shareFile(uri: string, format: ExportFormat): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: MIME[format] });
  return true;
}
