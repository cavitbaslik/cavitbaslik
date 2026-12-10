// Model catalog. Models are never bundled with the app; they are downloaded on demand.
// TODO(verify): URLs, sizes and sha256 values must be verified against the upstream files before release.
export type ModelKind = 'whisper' | 'llm';

export interface ModelSpec {
  id: string;
  kind: ModelKind;
  label: string;
  fileName: string;
  url: string;
  sizeBytes: number;
  /** null = not yet verified upstream (TODO); download then completes unverified. */
  sha256: string | null;
}

const HF_WHISPER = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main'; // TODO(verify)

export const MODEL_CATALOG: readonly ModelSpec[] = [
  {
    id: 'whisper-base-q5',
    kind: 'whisper',
    label: 'Whisper base (q5)',
    fileName: 'ggml-base-q5_1.bin',
    url: `${HF_WHISPER}/ggml-base-q5_1.bin`, // TODO(verify)
    sizeBytes: 59_700_000, // TODO(verify) ~57 MB
    sha256: null, // TODO(verify)
  },
  {
    id: 'whisper-small-q5',
    kind: 'whisper',
    label: 'Whisper small (q5)',
    fileName: 'ggml-small-q5_1.bin',
    url: `${HF_WHISPER}/ggml-small-q5_1.bin`, // TODO(verify)
    sizeBytes: 190_000_000, // TODO(verify) ~181 MB
    sha256: null, // TODO(verify)
  },
];
