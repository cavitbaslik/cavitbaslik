# Görev Planı (kredi dostu: her faz küçük, bitince kapanır)

Durum: `[ ]` bekliyor · `[~]` sürüyor · `[x]` bitti. Sahip = ajan.
Opus kapıları (Müdür): **K1** plan onayı · **K2** mimari onayı (Faz 0 sonu) · **K3** yayın öncesi son onay.

## Faz 0 — Temel (ürün-mimari, ui-ux)
- [ ] Şartname + mimari kullanıcı onayı (K1, K2) — müdür
- [x] Tasarım tokenları (MoMent pembe/magenta, açık/koyu), ana bileşenler — ui-ux
- [x] 10 ekranın mobil tel kafesi (metin tabanlı + kısa HTML) — ui-ux
- [x] Expo projesi, klasör yapısı, lint/test iskeleti — mobil (CI iskeleti qa-devops için açık)
- [x] CI iskeleti (GitHub Actions ci.yml, eas.json profilleri, npm run size bundle bütçesi) — qa-devops

## Faz 1 — Çekirdek (offline)
- [x] SQLite şema + migrasyon + repository katmanı — veri-ai
- [x] Auth ekranları (taslak, mock) — mobil
- [x] Toplantılar: liste/takvim/oluştur/düzenle — mobil
- [x] Aksiyonlar: liste/durum/yerel bildirim — mobil (yerel bildirim TODO: Faz sonrası)
- [x] Dashboard — mobil

## Faz 2 — Kayıt ve transkript
- [x] Arka planda dayanıklı ses kaydı: 5 dk dilimler, 2 sn örtüşme (örtüşme yok: en küçük boşluklu durdur-başlat), kesinti kurtarma — mobil (cihazda test edilmedi)
- [x] StorageBudget servisi (2 GB sınırı, boş alan uyarısı, ses silme) — veri-ai
- [x] Ses dosyası yükleme — mobil (tek dilim; 5 dk kesme Whisper aşamasında) (cihazda test edilmedi)
- [x] Kaydı DB/kuyruğa bağlama: dilim → segmentsRepo + SegmentQueue (sahte motorlar), notlar → notes, Kayıt dilimleri bölümü, Depolama ayarları, keepAudio anahtarı (açık) — mobil (cihazda test edilmedi)
- [x] Kayıt başlangıç çökmesi + hata günlüğü: RecordScreen zustand seçici sonsuz döngüsü düzeltildi, başlatma yolu savunmacı, ErrorBoundary + global hata yakalayıcı + errors.log + Ayarlar/Hata günlüğü, render testi — mobil (cihazda test edilmedi)
- [x] Kayıt güvenilirliği + dinleme: move idempotent (Destination already exists), dilim tek-sefer kapatma, SQLite yazma kuyruğu + busy_timeout + SQLITE_BUSY yeniden deneme, Bitir özeti, dilim oynatıcı + sıralı dinleme, Çıktı bölümleri, Depolama'da klasör sayacı — mobil (cihazda test edilmedi)
- [x] Model indirme yöneticisi (Wi-Fi uyarısı, devam ettirme, silme) — veri-ai
- [x] whisper.rn entegrasyonu: WhisperTranscriber + yerel AAC→WAV modülü, model kataloğu/ayarlar UI, kuyruk kapısı (kayıtta bekle) — veri-ai (cihazda test edilmedi; native modül derlenmedi)
- [ ] Transkript ekranı + oynatıcı senkronu — mobil

## Faz 3 — Yapay zekâ çıktıları
- [x] PII maskeleme (+ birim testler) — veri-ai (TCKN doğrulamalı, telefon, e-posta, IBAN TR, kart/Luhn)
- [~] Engine arayüzü: Gemini ✓ (GEÇİCİ: kullanıcının kendi anahtarı, secrets.json; backend Edge Function gelince değişecek) · yerel llama.rn YOK (Faz sonrası; yerel seçiliyse özet atlanır, kullanıcıya bildirilir) — veri-ai + backend
- [x] Dilim raporu (5 dk) + canlı rapor akışı; toplantı sonu nihai rapor (map-reduce, çelişki/tekilleştirme) — veri-ai
- [x] Özet/karar/aksiyon JSON şeması + şablonlar (6 toplantı türü) — veri-ai
- [x] Çalışma alanı 4 adımlı akış — mobil (cihazda doğrulanacak)
- [~] Tutanak: taslak, düzenle, onay, PDF + HTML + düz metin, paylaşım ✓ (cihazda doğrulanacak) · DOCX ertelendi (ağır kütüphane eklenmedi) · e-posta/push dağıtımı backend ile — mobil + backend

## Faz 4 — Bulut ve ekip
- [ ] Supabase şeması + RLS + Auth — backend
- [ ] Sync (outbox) — veri-ai + backend
- [ ] Push bildirimleri — backend + mobil
- [ ] Katılımcı / ekip / davet (davet kodu + e-posta, süreli kod) — backend + mobil
- [ ] KVKK: onay kaydı, otomatik imha işi, denetim logu — backend

## Faz 5 — Hafıza, analitik, yönetim
- [ ] FTS5 arama + "Soru sor" — veri-ai + mobil
- [ ] Analitik ekranı — mobil
- [ ] Yönetim & Denetim Logları — mobil + backend

## Faz 6 — Sertleştirme ve yayın (qa-devops)
- [ ] Paket boyutu bütçesi (≤ 40 MB) CI'da kontrol
- [ ] Performans: soğuk açılış, uzun liste, 1 saatlik kayıt testi (orta/düşük cihaz)
- [ ] Çevrimdışı/kötü ağ/çökme senaryoları
- [ ] Güvenlik taraması, bağımlılık denetimi
- [ ] EAS Build, TestFlight / Play İç Test, mağaza varlıkları
- [ ] Son onay (K3) — müdür

- [x] Toplu paket 1 (işlevsel): varsayılan tarih "şimdi", hızlı kayıt + planlı seçimi, çift başlık, form klavye, sistem tarih/saat seçici, Ekipler ekranı/modal, kalıcı tema (settings.json) — cihazda doğrulanacak
- [x] Toplu paket 2 (görsel cila): Ionicons sekme ikonları + magenta seçili, BrandMark/Wordmark, ortak AppHeader (zil rozeti/tema/avatar), magenta hero kart, durum rozetleri, koyu tema kontrast testi, boş durum ikonları — cihazda doğrulanacak
