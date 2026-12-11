const IN_PROGRESS = /^rec-(.+)_(\d+)\.(aac|m4a)$/;

const pad = (n: number) => String(n).padStart(4, '0');

/** Base name (no extension) of a file that is still being written. */
export function inProgressBaseName(meetingId: string, idx: number) {
  return `rec-${meetingId}_${idx}`;
}

export function parseInProgressName(
  name: string,
): { meetingId: string; idx: number; ext: string } | null {
  const m = IN_PROGRESS.exec(name);
  return m ? { meetingId: m[1], idx: Number(m[2]), ext: `.${m[3]}` } : null;
}

/** Final file name of a closed segment, sortable lexicographically. */
export function segmentFileName(idx: number, extension: string) {
  return `seg-${pad(idx)}${extension}`;
}

export function parseSegmentFileName(name: string): number | null {
  const m = /^seg-(\d+)(?:-\d+)?\.(aac|m4a|mp3|wav|ogg|opus|flac|mp4|3gp|amr|webm)$/.exec(name);
  return m ? Number(m[1]) : null;
}

/** Imported (uploaded) audio is stored as a single segment 0 keeping its original extension. */
export function importedFileName(sourceName: string) {
  const dot = sourceName.lastIndexOf('.');
  const ext =
    dot >= 0
      ? sourceName
          .slice(dot)
          .toLowerCase()
          .replace(/[^a-z0-9.]/g, '')
      : '';
  return segmentFileName(0, ext.length > 1 ? ext : '.m4a');
}

export function meetingRecordingDir(root: string, meetingId: string) {
  return `${root.replace(/\/+$/, '')}/${meetingId}`;
}

export function joinPath(dir: string, name: string) {
  return `${dir.replace(/\/+$/, '')}/${name}`;
}

/** Next free segment index given already-stored file names of a meeting. */
export function nextSegmentIndex(existingNames: string[]) {
  let max = -1;
  for (const n of existingNames) {
    const i = parseSegmentFileName(n);
    if (i !== null && i > max) max = i;
  }
  return max + 1;
}
