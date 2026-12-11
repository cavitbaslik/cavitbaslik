// Model catalog. Models are never bundled with the app; they are downloaded on demand.
// URLs: ggerganov/whisper.cpp on Hugging Face (file names are the official ggml releases).
// TODO(verify): exact sizes (checked only against the server's content-length) and sha256 before release.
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

const HF_WHISPER = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main';

/** Default: fast, ~60 MB; `small` is the higher-quality option. */
export const DEFAULT_WHISPER_MODEL_ID = 'whisper-base-q5';

export const MODEL_CATALOG: readonly ModelSpec[] = [
  {
    id: 'whisper-base-q5',
    kind: 'whisper',
    label: 'Whisper base (q5)',
    fileName: 'ggml-base-q5_1.bin',
    url: `${HF_WHISPER}/ggml-base-q5_1.bin`,
    sizeBytes: 59_700_000, // TODO(verify) ~57 MB
    sha256: null, // TODO(verify)
  },
  {
    id: 'whisper-small-q5',
    kind: 'whisper',
    label: 'Whisper small (q5)',
    fileName: 'ggml-small-q5_1.bin',
    url: `${HF_WHISPER}/ggml-small-q5_1.bin`,
    sizeBytes: 190_000_000, // TODO(verify) ~181 MB
    sha256: null, // TODO(verify)
  },
];
