# Mimari (v0.1)

## Teknoloji seçimleri
| Katman | Seçim | Gerekçe |
|---|---|---|
| Mobil | **React Native + Expo (dev build) + TypeScript** | Tek kod tabanı iOS+Android; web arayüzüyle (JS) ekibin dili ortak; native modül (whisper.rn / llama.rn) için dev build şart (Expo Go yetmez). |
| Navigasyon / durum | Expo Router, Zustand, TanStack Query | Küçük, hızlı. |
| Yerel veri | **SQLite (expo-sqlite) + FTS5**, şifreli | Offline-first, tam metin arama. |
| Ses | expo-audio (arka plan kayıt, M4A/AAC 16 kHz mono ≈ 14 MB/saat) | Küçük dosya; Whisper'a uygun örnekleme. |
| Transkripsiyon | **whisper.rn** (whisper.cpp), model: `small-q5` (Türkçe için varsayılan, ~180 MB) / `base-q5` (~60 MB, zayıf cihaz) | İlk kullanımda indirilir, pakete gömülmez. |
| Yerel LLM | **llama.rn** (llama.cpp) + 1–3B kuantize model (opsiyonel indirme, ~0.8–2 GB) | Gizli toplantılar için tamamen internetsiz özet. |
| Bulut AI | **Gemini** (Edge Function arkasında, yalnız maskelenmiş metin) | Ücretsiz katman, yüksek kalite. |
| Backend | **Supabase**: Postgres + Auth + RLS + Storage + Realtime + Edge Functions | Sıfır sunucu yönetimi, düşük maliyet, web sitesi de aynı API'yi kullanır. |
| Push | Expo Notifications (FCM/APNs) + yerel bildirimler | Aksiyon hatırlatmaları internetsiz de çalışsın diye yerel. |
| Dışa aktarma | PDF: expo-print (HTML şablon); DOCX: hafif üretici (docx kütüphanesi, tembel yüklenir) | |
| CI/CD | GitHub Actions + EAS Build/Submit | |

## Neden "boyut küçük" kalır?
- Modeller APK/IPA içinde yok; indirilir, silinebilir, depolama ekranında gösterilir.
- Hermes + R8/ProGuard, ABI başına bölünmüş APK/AAB, kullanılmayan kütüphane yok, görseller SVG/WebP.
- İkincil ekranlar (Analitik, DOCX üretimi) tembel yüklenir.

## Katmanlar ve klasör yapısı
```
app/                     Expo Router ekranları (ince)
src/features/{meetings,recording,workspace,memory,actions,analytics,admin,auth}/
src/ai/{transcribe,summarize,pii,engines}/   motor arayüzü: Engine{transcribe, summarize}
src/db/                  şema, migrasyon, repository'ler (UI yalnız burayı çağırır)
src/sync/                outbox kuyruğu, çakışma çözümü
src/ui/                  tasarım sistemi (tokens, bileşenler)
supabase/                migrations, RLS, edge functions
docs/
```

## Offline-first veri akışı
1. Tüm yazmalar **önce SQLite'a** gider (UI anında güncellenir) ve `outbox` tablosuna kayıt düşer.
2. Sync işçisi: bağlantı + oturum varsa outbox'ı sırayla gönderir (idempotent, `client_id` + `updated_at`), sunucudan değişiklikleri çeker. Çakışma: alan bazlı "son yazan kazanır", tutanak onaydan sonra kilitli (salt okunur).
3. Ses dosyaları varsayılan olarak **yalnız cihazda**; kullanıcı isterse şifreli yüklenir (Storage, imzalı URL).
4. Ağ hatası kullanıcıya hata olarak gösterilmez; "Senkron bekliyor" rozeti görünür.

## AI hattı (kayıt → tutanak)
```
Kayıt (parça parça diske yazılır, kesilse de kaybolmaz)
 → VAD ile sessizlik atla → 30 sn pencerelerle Whisper → transkript parçaları (zaman damgalı) DB'ye
 → PII maskele (regex)
 → Motor: Yerel LLM | Gemini  →  {özet, kararlar, aksiyonlar[{kim, ne, tarih}], notlar}
 → Şablon (toplantı türüne göre) → Tutanak taslağı → Onay → Dağıtım (PDF/DOCX + bildirim)
```
- İşler bir **kuyrukta** (durum: bekliyor/çalışıyor/duraklatıldı/bitti); uygulama kapanırsa kaldığı yerden devam eder.
- Ağır işlem koşulları: şarjda veya pil > %30, sıcaklık yüksekse duraklat. iOS arka plan sınırı: uzun işlem için uygulama açıkken "işleniyor" ekranı + bittiğinde yerel bildirim; Android'de foreground service.
- Hafıza araması: FTS5 → ilgili parçalar → seçili motorla yanıt; kaynak linkli; yoksa "bulunamadı".

### Dilimli işleme (5 dk) ve depolama bütçesi
- `recording_segments(meeting_id, idx, start_ms, audio_path, status: recording|queued|transcribing|summarized|failed, transcript_ready, report_id)`.
- Kaydedici her 5 dk'da dosyayı kapatıp yenisini açar (kesintisiz geçiş, ~0 boşluk; dilim sınırında 2 sn örtüşme ile kelime kaybı önlenir).
- Dilim işleyici kuyruğu: `queued → transcribing → summarizing → done`, ardından **ses dosyası silinir**; sıra dışı/başarısız dilim yeniden denenir (ses silinmeden önce transkript + rapor DB'ye commit edilmiş olmalı).
- Dilim raporu: yalnız o dilimin transkripti + önceki dilimlerden kısa "bağlam notu" (≤ 300 token) ile üretilir → bağlam küçük, hızlı.
- **Nihai rapor (map-reduce):** dilim raporları + aksiyon/karar listeleri tek istemde birleştirilir (gerekirse hiyerarşik: 5 dilim → ara özet → nihai); transkriptin tamamı yerine raporlar kullanılır, bu yüzden 40–120 dk toplantı tek bağlama sığar. Çelişki kuralı: sonraki dilim önceki kararı geçersiz kılar.
- Depolama: `StorageBudget` servisi — uygulama verisi (DB + sesler + modeller) takip edilir, 2 GB sınırı; model önbelleği en büyük kalem (yerel LLM 0,8–2 GB), bu yüzden yerel LLM ve Whisper `small` birlikte seçilirse uyarı; kayıt öncesi boş alan kontrolü.
- Tahmini ses boyutu: 40 dk ≈ 10 MB, yani asıl risk modellerdir; video kaydedilmediği için toplantı süresi depolamayı zorlamaz.

### Cihaz içi Whisper (whisper.rn 0.7.4) — ses girdisi kararı
- Doğrulama (node_modules/whisper.rn yerel kodu): `transcribe()` yalnız **WAV 16-bit PCM** (mono/stereo, kendi yeniden örnekler) kabul eder; AAC/MP3/FLAC çözülmez. expo-audio Android'de WAV/PCM kaydı vermediği için kayıt formatı (kesintiye dayanıklı ADTS .aac) korunur.
- Seçim: küçük yerel Expo modülü `modules/moment-audio` (Kotlin, Android `MediaExtractor`+`MediaCodec`, akışlı → 16 kHz mono WAV; Google servisi yok, APK etkisi ≈ 0). Geçici WAV her dilimde silinir. iOS: `.m4a` için henüz çözücü yok (TODO, hedef cihaz Android).
- Bellek/eşzamanlılık: tek model bağlamı, tek eşzamanlı transkripsiyon, 60 sn boşta kalınca bağlam serbest. Model yoksa `MODEL_MISSING`.
- Kayıt önceliği: kayıt sürerken `canRun()` false → dilimler `queued` kalır, kayıt bitince/model kurulunca `queue.resume()` (aiAutostart). Pil/sıcaklık geçidi için expo-battery henüz yok (TODO).
- Model: varsayılan `whisper-base-q5` (~60 MB), seçenek `small-q5` (~190 MB); sha256 yok → indirme sonrası sunucu content-length ile boyut doğrulaması. İndirme Android'de kill sonrası `.part` boyutundan (HTTP Range) devam eder.

## Veri modeli (özet)
`users, orgs, teams, team_members, invites(code, email, team_id, expires_at, role), meeting_segment_reports, meetings(type, status, engine, scheduled_at, location_mode, project, agenda, destroy_at), participants, recordings, transcript_segments(start_ms, end_ms, speaker, text), notes, summaries, decisions, actions(owner, due, status), minutes(status: draft|approved|distributed, approved_by, version), consents, audit_logs, notifications, outbox(local), model_files(local)`. Tüm tablolar `org_id` taşır; RLS ile org + ekip bazlı erişim.

## API (Supabase) — sözleşme önce yazılır
Auth (e-posta, Apple, Google) · `meetings`, `actions`, `minutes` CRUD (PostgREST) · Edge Functions: `summarize` (Gemini proxy + kota), `distribute-minutes` (e-posta/push), `purge-expired` (zamanlanmış otomatik imha) · Realtime: onay/aksiyon bildirimleri.

## Riskler (dürüstçe)
| Risk | Önlem |
|---|---|
| Yerel modellerde Türkçe kalite (özellikle küçük LLM) | Whisper `small` varsayılan; yerel LLM çıktısını şablonlu/JSON-şemalı üret, kullanıcı düzenleyebilsin; zayıf kaliteyi önceden uyar, Gemini'yi öner. |
| 1 saatlik kaydın cihazda işlenmesi uzun sürer / ısınır | Chunk + devam ettirme, şarj/pil koşulu, ilerleme göstergesi, isteğe bağlı "bulutta işle (metin)". |
| iOS arka plan kısıtı | Kayıt arka planda serbest (audio background mode); AI işlemi ön planda/bildirimli. |
| Düşük RAM'li Android | Cihaz sınıfı testi; model boyutunu otomatik düşür. |
| Apple/Google mağaza politikaları (kayıt izni, gizlilik etiketleri) | Açık izin metinleri, gizlilik politikası, kayıt göstergesi. |
