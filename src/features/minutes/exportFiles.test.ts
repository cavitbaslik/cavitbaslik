import { exportBaseName } from './exportFiles';

it('builds a safe file name', () => {
  expect(exportBaseName('Haftalık Proje/Toplantısı: Çğş', new Date('2026-12-11T10:00:00Z'))).toBe(
    'Haftalik-Proje-Toplantisi-Cgs-2026-12-11',
  );
  expect(exportBaseName('???', new Date('2026-12-11T10:00:00Z'))).toBe('tutanak-2026-12-11');
});
