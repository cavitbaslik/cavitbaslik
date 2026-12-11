// Production summarizer: picks the engine per meeting. Local engine does not exist yet (post-Faz 3).
import { meetingsRepo } from '@/db/repos/meetingsRepo';
import { segmentsRepo } from '@/db/repos/segmentsRepo';
import type { SegmentReport, SummarizeInput, Summarizer } from '../pipeline/types';
import { GeminiSummarizer, buildContextNote } from './GeminiSummarizer';
import { readStoredReport } from './schema';
import { geminiKey } from './secrets';

let gemini: GeminiSummarizer | null = null;
export function getGeminiSummarizer(): GeminiSummarizer {
  gemini ??= new GeminiSummarizer({
    getApiKey: geminiKey.get,
    async getContext(meetingId, idx) {
      if (idx <= 0) return null;
      const prev = (await segmentsRepo.listByMeeting(meetingId)).find((s) => s.idx === idx - 1);
      return buildContextNote(readStoredReport(prev?.report_json ?? null));
    },
  });
  return gemini;
}

export class RoutingSummarizer implements Summarizer {
  async summarize(input: SummarizeInput): Promise<SegmentReport> {
    const meeting = await meetingsRepo.getById(input.meetingId);
    if (meeting?.engine === 'local') {
      // Honest skip: transcript stays, no summary is invented.
      return {
        summary: '',
        decisions: [],
        actions: [],
        notes: [],
        skipped: 'local_engine_unavailable',
      };
    }
    return getGeminiSummarizer().summarize(input);
  }
}
