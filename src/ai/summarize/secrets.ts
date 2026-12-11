// TEMPORARY dev storage for the user's own Gemini key: documentDirectory/secrets.json (separate from
// settings.json). The key is never logged. To be replaced by the backend proxy (Faz 4).
export interface SecretsFs {
  read(): string | null;
  write(text: string): void;
}

interface Secrets {
  geminiKey?: string;
}

function load(fs: SecretsFs): Secrets {
  try {
    const raw = JSON.parse(fs.read() ?? '{}') as Secrets | null;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function getGeminiKey(fs: SecretsFs): string | null {
  const k = load(fs).geminiKey;
  return typeof k === 'string' && k.trim() ? k.trim() : null;
}

/** Returns false when the file could not be written. */
export function setGeminiKey(fs: SecretsFs, key: string | null): boolean {
  try {
    const next = { ...load(fs) };
    if (key && key.trim()) next.geminiKey = key.trim();
    else delete next.geminiKey;
    fs.write(JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** "AIza••••••abcd" — never the full key. */
export function maskKey(key: string): string {
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

function secretsFile() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  return new File(Paths.document, 'secrets.json');
}

export const expoSecretsFs: SecretsFs = {
  read() {
    const f = secretsFile();
    return f.exists ? f.textSync() : null;
  },
  write(text) {
    const f = secretsFile();
    if (!f.exists) f.create({ intermediates: true });
    f.writeSync(text);
  },
};

export const geminiKey = {
  get: () => getGeminiKey(expoSecretsFs),
  set: (k: string | null) => setGeminiKey(expoSecretsFs, k),
};
