export interface TranscriptChunk {
  /** Offsets relative to the segment start. */
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string | null;
}

export type SegmentReport = Record<string, unknown>;

export interface TranscribeInput {
  segmentId: string;
  meetingId: string;
  idx: number;
  audioPath: string;
}
export interface Transcriber {
  transcribe(input: TranscribeInput): Promise<TranscriptChunk[]>;
}

export interface SummarizeInput {
  segmentId: string;
  meetingId: string;
  idx: number;
  transcript: TranscriptChunk[];
}
export interface Summarizer {
  /** Must return a schema-valid report; throw to trigger retry. */
  summarize(input: SummarizeInput): Promise<SegmentReport>;
}

export interface AudioStore {
  remove(path: string): Promise<void>;
}
