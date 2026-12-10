import { tr } from './tr';

it('has Turkish titles for all five tabs', () => {
  expect(Object.values(tr.tabs)).toEqual([
    'Ana Sayfa',
    'Toplantılar',
    'Kayıt',
    'Hafıza',
    'Aksiyonlar',
  ]);
});
