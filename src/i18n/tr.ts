export const tr = {
  app: { name: 'MoMent' },
  tabs: {
    home: 'Ana Sayfa',
    meetings: 'Toplantılar',
    record: 'Kayıt',
    memory: 'Hafıza',
    actions: 'Aksiyonlar',
  },
  placeholder: {
    home: 'Ana sayfa yakında burada olacak.',
    meetings: 'Toplantı listesi yakında burada olacak.',
    record: 'Kayıt ekranı yakında burada olacak.',
    memory: 'Hafıza araması yakında burada olacak.',
    actions: 'Aksiyon listesi yakında burada olacak.',
  },
} as const;

export type Translations = typeof tr;
