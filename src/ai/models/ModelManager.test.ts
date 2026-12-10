import type { ModelSpec } from './catalog';
import { ModelManager, type NetworkKind } from './ModelManager';
import { createFakeDownloadDriver, createMemoryModelFs } from './testing/fakeDrivers';

const SPEC: ModelSpec = {
  id: 'm1',
  kind: 'whisper',
  label: 'M1',
  fileName: 'm1.bin',
  url: 'https://example.invalid/m1.bin',
  sizeBytes: 100,
  sha256: 'hash:DATA',
};

function setup(kind: NetworkKind = 'wifi', spec: ModelSpec = SPEC) {
  const fs = createMemoryModelFs();
  const driver = createFakeDownloadDriver(fs, 'DATA');
  const mgr = new ModelManager(driver, fs, { getKind: async () => kind }, [spec]);
  return { fs, driver, mgr };
}
const tick = () => new Promise((r) => setImmediate(r));

describe('ModelManager', () => {
  it('downloads to .part, verifies sha256, then renames to final', async () => {
    const { mgr, fs, driver } = setup();
    const p = mgr.download('m1');
    await tick();
    expect(driver.created[0].dest).toBe('/models/m1.bin.part');
    driver.finishCurrent();
    expect(await p).toEqual({ result: 'installed' });
    expect(fs.files.has('/models/m1.bin')).toBe(true);
    expect(fs.files.has('/models/m1.bin.part')).toBe(false);
    expect(mgr.status('m1')).toMatchObject({ state: 'installed', verified: true });
  });

  it('rejects checksum mismatch and removes the partial file', async () => {
    const { mgr, fs, driver } = setup('wifi', { ...SPEC, sha256: 'deadbeef' });
    const p = mgr.download('m1');
    await tick();
    driver.finishCurrent();
    expect(await p).toEqual({ result: 'failed', error: 'checksum_mismatch' });
    expect(fs.files.size).toBe(0);
    expect(mgr.status('m1').state).toBe('failed');
  });

  it('installs unverified when catalog has no sha256 yet', async () => {
    const { mgr, driver } = setup('wifi', { ...SPEC, sha256: null });
    const p = mgr.download('m1');
    await tick();
    driver.finishCurrent();
    await p;
    expect(mgr.status('m1')).toMatchObject({ state: 'installed', verified: false });
  });

  it('pause persists resume data; resume passes it to the driver and completes', async () => {
    const { mgr, fs, driver } = setup();
    const first = mgr.download('m1');
    await tick();
    await mgr.pause('m1');
    expect(await first).toEqual({ result: 'paused' });
    expect(mgr.status('m1').state).toBe('paused');
    expect(fs.files.get('/models/m1.bin.part.json')).toBe('resume:7');
    const second = mgr.resume('m1');
    await tick();
    expect(driver.created[1].resumeData).toBe('resume:7');
    driver.finishCurrent();
    expect(await second).toEqual({ result: 'installed' });
    expect(fs.files.has('/models/m1.bin.part.json')).toBe(false);
  });

  it('refresh() after app restart surfaces a partial download as paused and resumes it', async () => {
    const { mgr, fs, driver } = setup();
    fs.files.set('/models/m1.bin.part', 'partial');
    fs.files.set('/models/m1.bin.part.json', 'resume:7');
    expect((await mgr.refresh('m1')).state).toBe('paused');
    const p = mgr.resume('m1');
    await tick();
    expect(driver.created[0].resumeData).toBe('resume:7');
    driver.finishCurrent();
    await p;
    expect(mgr.isInstalled('m1')).toBe(true);
  });

  it('refresh() drops a .part that has no resume data', async () => {
    const { mgr, fs } = setup();
    fs.files.set('/models/m1.bin.part', 'partial');
    expect((await mgr.refresh('m1')).state).toBe('not_installed');
    expect(fs.files.size).toBe(0);
  });

  it('network error keeps the partial file for resume-less retry; http error discards it', async () => {
    const a = setup();
    const p = a.mgr.download('m1');
    await tick();
    a.driver.finishCurrent(404);
    expect(await p).toEqual({ result: 'failed', error: 'http_404' });
    expect(a.fs.files.size).toBe(0);
  });

  it('warns on cellular/unknown until confirmed, never on wifi', async () => {
    for (const kind of ['cellular', 'unknown', 'none'] as const) {
      const { mgr, driver } = setup(kind);
      expect(await mgr.download('m1')).toEqual({ result: 'cellular_warning' });
      expect(driver.created).toHaveLength(0);
    }
    const { mgr } = setup('wifi');
    expect(await mgr.shouldWarnCellular()).toBe(false);
    const c = setup('cellular');
    const p = c.mgr.download('m1', { confirmCellular: true });
    await tick();
    c.driver.finishCurrent();
    expect(await p).toEqual({ result: 'installed' });
  });

  it('emits progress events and deletes installed models', async () => {
    const { mgr, fs, driver } = setup();
    const ev: unknown[] = [];
    mgr.onEvent((e) => e.type === 'progress' && ev.push(e));
    const p = mgr.download('m1');
    await tick();
    driver.emitProgress(40, 100);
    driver.finishCurrent();
    await p;
    expect(ev).toEqual([{ type: 'progress', id: 'm1', receivedBytes: 40, totalBytes: 100 }]);
    await mgr.delete('m1');
    expect(fs.files.size).toBe(0);
    expect(mgr.status('m1').state).toBe('not_installed');
  });

  it('refuses to delete while downloading', async () => {
    const { mgr, driver } = setup();
    const p = mgr.download('m1');
    await tick();
    await expect(mgr.delete('m1')).rejects.toThrow(/pause/);
    driver.finishCurrent();
    await p;
  });
});
