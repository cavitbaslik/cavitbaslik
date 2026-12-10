// JS bundle size budget check for `npx expo export` output (dist/).
// Usage: node scripts/check-bundle-size.mjs [distDir]
import { readdir, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';

const BUDGET_MB = 8; // Varsayılan JS bütçesi (MB)
const BUDGET_BYTES = BUDGET_MB * 1024 * 1024;
const JS_EXTENSIONS = new Set(['.js', '.hbc']); // Hermes bytecode dahil

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...((await walk(full)) ?? []));
    } else if (JS_EXTENSIONS.has(extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

const distDir = process.argv[2] ?? 'dist';
const files = await walk(distDir);

if (files === null) {
  console.error(`HATA: "${distDir}" bulunamadı. Önce "npx expo export" çalıştırın.`);
  process.exit(1);
}
if (files.length === 0) {
  console.error(`HATA: "${distDir}" içinde JS dosyası yok.`);
  process.exit(1);
}

let total = 0;
for (const file of files) {
  total += (await stat(file)).size;
}

const mb = (total / (1024 * 1024)).toFixed(2);
console.log(`JS bundle toplamı: ${mb} MB (${files.length} dosya), bütçe: ${BUDGET_MB} MB`);

if (total > BUDGET_BYTES) {
  console.error(`HATA: JS bundle bütçeyi aşıyor (${mb} MB > ${BUDGET_MB} MB).`);
  process.exit(1);
}
console.log('OK: bütçe içinde.');
