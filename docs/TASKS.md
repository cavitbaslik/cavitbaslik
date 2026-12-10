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
- [ ] Arka planda dayanıklı ses kaydı: 5 dk dilimler, 2 sn örtüşme, kesinti kurtarma — mobil
- [ ] StorageBudget servisi (2 GB sınırı, boş alan uyarısı, ses silme) — veri-ai
- [ ] Ses dosyası yükleme — mobil
- [ ] Model indirme yöneticisi (Wi-Fi uyarısı, devam ettirme, silme) — veri-ai
- [ ] whisper.rn entegrasyonu, chunk + kuyruk + ilerleme — veri-ai
- [ ] Transkript ekranı + oynatıcı senkronu — mobil

## Faz 3 — Yapay zekâ çıktıları
- [ ] PII maskeleme (+ birim testler) — veri-ai
- [ ] Engine arayüzü: Gemini (Edge Function) ve yerel llama.rn — veri-ai + backend
- [ ] Dilim raporu (5 dk) + canlı rapor akışı; toplantı sonu nihai rapor (map-reduce, çelişki/tekilleştirme) — veri-ai
- [ ] Özet/karar/aksiyon JSON şeması + şablonlar (6 toplantı türü) — veri-ai
- [ ] Çalışma alanı 4 adımlı akış — mobil
- [ ] Tutanak: taslak, düzenle, onay, PDF/DOCX, dağıtım — mobil + backend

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
