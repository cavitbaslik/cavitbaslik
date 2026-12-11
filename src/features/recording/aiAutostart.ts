// Keeps the transcription queue in step with its gate: recording ends or a model finishes installing -> resume.
import { logError } from '@/lib/errorLog';

import {
  getModelManager,
  selectWhisperInstalled,
  setRecordingActive,
  useModels,
} from './aiServices';
import { useRecordingStore } from './RecordingController';
import { getSegmentQueue } from './services';

let started = false;

export function startAiAutostart(): void {
  if (started) return;
  started = true;
  const resume = () =>
    void getSegmentQueue()
      .resume()
      .catch((e) => logError('queue.resume', e));

  setRecordingActive(useRecordingStore.getState().snapshot.state !== 'idle');
  useRecordingStore.subscribe((st, prev) => {
    const active = st.snapshot.state !== 'idle';
    if (active === (prev.snapshot.state !== 'idle')) return;
    setRecordingActive(active);
    if (!active) resume(); // recording finished: process what was deferred
  });

  void getModelManager().catch((e) => logError('models.init', e));
  let installed = selectWhisperInstalled(useModels.getState());
  useModels.subscribe((st) => {
    const now = selectWhisperInstalled(st);
    if (now && !installed) resume(); // model just installed: start processing queued segments
    installed = now;
  });
}
