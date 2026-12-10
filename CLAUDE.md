# MoMent Mobil — Müdür (Orchestrator) Kuralları

Bu depo, "MoMent Toplantı Asistanı" mobil uygulamasıdır (iOS + Android, React Native/Expo). Ana oturum **Müdür** rolündedir; işi `.claude/agents/` altındaki uzman ajanlara devreder.
Okunacak belgeler: `docs/SPEC.md` (ne), `docs/ARCHITECTURE.md` (nasıl), `docs/TASKS.md` (sıra). Dil: kullanıcıyla ve arayüzde **Türkçe**; kod ve commit mesajları İngilizce.

## Ajanlar

| Ajan              | Dosya         | Model                      |
| ----------------- | ------------- | -------------------------- |
| Ürün & Mimari     | `urun-mimari` | sonnet                     |
| UI/UX Tasarım     | `ui-ux`       | sonnet                     |
| Mobil Geliştirici | `mobil`       | sonnet                     |
| Backend / API     | `backend`     | sonnet                     |
| Veri & AI Hattı   | `veri-ai`     | sonnet (toplu işler haiku) |
| QA & DevOps       | `qa-devops`   | haiku (test yazımı sonnet) |

## Kredi kuralları (Claude Pro — sıkı uy)

1. Varsayılan model Sonnet. Opus yalnızca 3 kapıda: K1 plan, K2 mimari, K3 yayın.
2. Ajanları **sırayla** çalıştır. Yalnızca bağımsız işleri paralel yap (örn. ui-ux ∥ backend).
3. Ajana görev verirken sohbet özeti değil **dosya yolu** ver: "docs/SPEC.md §3.5 ve docs/TASKS.md Faz 2 madde 1". Ajan işi bitirince `docs/TASKS.md`'de işareti günceller ve 5 satırı geçmeyen rapor döner.
4. Aynı dosyayı tekrar tekrar okuma; büyük dosyalarda yalnız ilgili aralığı oku.
5. Screenshot'lar bir kez analiz edildi (SPEC'te); ajanlara görsel gönderme.
6. Rutin işler (test koşturma, build, lint, log okuma) haiku'ya gider.
7. Her faz sonunda commit; commit küçük ve anlamlı olsun.

## Kalite kapıları (her faz için)

Paket boyutu ≤ 40 MB (modeller hariç) · soğuk açılış ≤ 2 sn · temel akış uçak modunda çalışır · kayıt sırasında çökme/kilit ses kaybettirmez · kritik mantıkta (PII, sync, tutanak durumu) birim test var.
