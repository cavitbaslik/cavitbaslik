// Placeholder engines until whisper.rn and the LLM engines are integrated.
import type { SegmentReport, Summarizer, Transcriber, TranscriptChunk } from './types';

export class FakeTranscriber implements Transcriber {
  async transcribe(): Promise<TranscriptChunk[]> {
    return [];
  }
}

export class FakeSummarizer implements Summarizer {
  async summarize(input: { transcript: TranscriptChunk[] }): Promise<SegmentReport> {
    return {
      summary: input.transcript.length
        ? input.transcript.map((c) => c.text).join(' ')
        : 'bulunamadı',
      decisions: [],
      actions: [],
      notes: [],
    };
  }
}
