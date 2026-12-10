# MoMent Mobil — Ekran Tel Kafesi (10 ekran)

Kaynak: docs/SPEC.md §3, §4.1. Bileşen adları: COMPONENTS.md. Tokenlar: src/ui/tokens.ts.

Genel kurallar
- Alt sekme: `Ana Sayfa | Toplantılar | (●Kayıt) | Hafıza | Aksiyonlar`. Kayıt ekranı ve Çalışma Alanı tam ekran olabilir; diğerlerinde sekme görünür.
- Tüm dokunma hedefleri ≥44 pt; birincil eylemler alt yarıda (tek elle). Üst sağ: bildirim zili, tema, "Daha Fazla".
- Ortak durumlar: **Yükleniyor** = Skeleton. **Boş** = EmptyState (ikon + tek cümle + CTA). **Hata** = Banner(error) + "Yeniden dene". **Offline** = Banner(offline) "Çevrimdışı — yerel çalışıyor"; bulut/Gemini ve push dışı her şey çalışır.

Sekme çubuğu (kısaltma `[TAB]`):
```
[TAB] Ana Sayfa | Toplantılar | ( ● ) | Hafıza | Aksiyonlar(3)
```

---
## 1. Ana Sayfa (Dashboard)
```
┌──────────────────────────────┐
│ MoMent         🔔  ◐  ⋯      │  zil/tema/Daha Fazla (44x44)
│ ┌──────────────────────────┐ │
│ │ Sıradaki toplantı        │ │  MeetingCard (vurgulu)
│ │ Scrum Daily  10:00  [Aç] │ │
│ └──────────────────────────┘ │
│ ┌────────┐ ┌────────┐        │
│ │ 12     │ │ 5      │        │  StatTile 2x2
│ │Bu ay   │ │Döküm ok│        │
│ ├────────┤ ├────────┤        │
│ │ 4 (1!) │ │ 2      │        │
│ │Aksiyon │ │Onay bkl│        │
│ └────────┘ └────────┘        │
│ Sizi bekleyenler  (kartlar)  │
│ Toplantılarım [Yaklaşan|Geçmiş]
│ Aksiyonlar [Bana|Yaklaşan]   │
│ Mini takvim • • •            │
│ [🔍 Hafızaya sor…]           │
│ [TAB]                        │
└──────────────────────────────┘
```
- Boş: "Sıradaki toplantı yok" + [Toplantı planla]. Yükleniyor: tile ve kart iskeleti. Hata: üstte banner. Offline: banner, veriler yerelden.
- Dokunma: tile = ilgili listeye filtreli git; kartlar ≥72 yükseklik.

## 2. Toplantılarım
```
┌──────────────────────────────┐
│ Toplantılarım      🔍  ⇪    │  arama, dışa aktar
│ [Yaklaşan][Tümü][Geçmiş]     │  Chip (kaydırmalı)
│ [Arge][Satış][+ Yeni grup]   │  ekip filtresi
│ ‹ Aralık 2026 ›  mini takvim │  noktalı günler; Ay/Hafta anahtarı
│ MeetingCard                  │
│ MeetingCard                  │
│                       ( + )  │  FAB sağ-alt (56)
│ [TAB]                        │
└──────────────────────────────┘
```
- Sıralama/tür filtresi: alt sheet. Boş: "Henüz toplantı yok" + [Yeni toplantı]. Arama sonucu boş: "Sonuç bulunamadı". Offline: normal çalışır; takvim bağlantıları (v2) gizli.

## 3. Yeni Toplantı
```
┌──────────────────────────────┐
│ ✕  Yeni Toplantı             │
│ Toplantı adı *  [__________] │
│ Tür  [Scrum Daily      ▾]    │  şablonu belirler
│ [Şimdi][1 saat sonra][Yarın 09:00]
│ Tarih-saat [__ __]           │
│ Ortam (Yüz yüze | Çevrimiçi) │  çevrimiçi: hoparlör uyarısı
│ Ekip ▾  Proje ▾  Katılımcılar│
│ Gündem (satır satır)         │
│ Motor: (Yerel | Gemini)      │  yerel: internetsiz, gizli
│ ──────────────────────────── │  yapışkan alt alan
│ [ Oluştur ve canlı kayda başla ]
│ [ Oluştur ve kayıt yükle ]   │
│ Vazgeç                       │
└──────────────────────────────┘
```
- Hata: ad boşsa alan altında "Toplantı adı gerekli". Yerel model yüklü değilse: "Model indirilmeli (Wi-Fi önerilir)". Offline: Gemini seçeneği pasif + açıklama. Düşük depolama (<500 MB): kayıt öncesi uyarı. Sekme çubuğu gizli (modal), eylem düğmeleri başparmak bölgesinde, 56 pt.

## 4. Canlı Kayıt
```
┌──────────────────────────────┐
│ Scrum Daily      Motor: Yerel│
│        ● KAYIT   00:23:41    │  timer
│   ▁▂▅▇▅▂▁▂▃▆▇▅▃▂  seviye    │  LevelMeter
│ Dilimler (5 dk)              │  SegmentTimeline
│ [1✓][2✓][3⟳][4 ●kayıt]      │
│  ✓ rapor hazır  ⟳ işleniyor  │
│  ● kaydediliyor ⏳ sırada ⚠ hata
│ ┌ Canlı rapor ─────────────┐ │  kaydırılabilir kartlar
│ │ Dilim 2 · 05:00–10:00 ✓  │ │
│ │ Özet: …                  │ │
│ │ Karar: … Aksiyon: …      │ │
│ │ Dilim 3 · işleniyor…     │ │
│ └──────────────────────────┘ │
│ [📌 Önemli] [✎ Not ekle]     │  zaman damgalı (44+)
│   (⏸)    ( ■ )   ← 88 pt     │  RecordButton + duraklat
│ [TAB gizli – kayıt modu]     │
└──────────────────────────────┘
```
Dilim durumları: `recording → queued → transcribing → reporting → done`; `error` (dokun: yeniden dene), kesinti sonrası kalanlar sürer. Canlı rapor akışı: her dilim bitince (5 dk) transkript → PII maskele → dilim raporu kartı yukarı eklenir, en yeni üstte/otomatik odak; dilim sesi işlenince silinir. Bitirince: "Toplu rapor hazırlanıyor" → Çalışma Alanı.
- Durum: duraklatıldı (turuncu şerit, ▶ devam); ekran kapalı = arka planda sürer + kalıcı bildirim; offline = yerel motorla sürer, Gemini ise dilimler sırada bekler ("Çevrimdışı — dilimler bağlanınca işlenecek"); izin yok = Banner(error) + [Ayarlara git]; depolama azalıyor = uyarı; pil <%20 = ağır işleme ertelenir notu. Durdurma: basılı tut 600 ms / onay sheet'i. Çevrimiçi toplantıda hoparlör önerisi bilgi bandı.

## 5. Toplantı Çalışma Alanı
```
┌──────────────────────────────┐
│ ‹ Scrum Daily      ⋯         │
│ Tür · Proje · Tarih · Motor  │
│ KVKK ▾ Aydınlatma ✓ PII ✓ İmha 10.03.2027
│ ①Kayıt ─②Transkript ─③Özet ─④Tutanak   StepProgress
│ ┌ adım içeriği ────────────┐ │
│ │ 1: notlar, yer imleri,   │ │
│ │    Canlı rapor (dilimler)│ │
│ │ 2: transkript (konuşan   │ │
│ │    kelime vurgulu)       │ │
│ │ 3: özet, karar, aksiyon  │ │
│ │ 4: şablon ▾ [Taslak üret]│ │
│ │    düzenle · Taslak→Onay→Dağıtım
│ └──────────────────────────┘ │
│ [Onayla (sahip)] [PDF][DOCX] │
│ ▶ ◂15 ▸15 1x  ━━●━━ Player   │
│ [TAB]                        │
└──────────────────────────────┘
```
- Yükleniyor: dilim ilerlemesi (ör. "Transkript 4/8"), kaldığı yerden devam. Boş: adım 3 "Henüz özet yok" + [Üret]. Hata: dilim bazlı yeniden dene. Offline: dışa aktarma yerel, dağıtım "bağlanınca gönderilecek". Onayla yalnız toplantı sahibine görünür; onay öncesi onay sheet'i. Player sekme çubuğunun üstünde sabit; ses silindiyse "Ses saklanmadı". Düğmeler 48 pt.

## 6. Toplantı Hafızası
```
┌──────────────────────────────┐
│ Hafıza                       │
│ (Soru sor | Kelimeyle ara)   │
│ [Soru yaz…               ➤]  │
│ Hızlı: [Kararlar][Bu hafta]… │
│ Yanıt kartı + Kaynaklar:     │
│  📎 Scrum Daily · 12:40 ›    │  dokun → transkript noktası
│ Son sorular        Temizle   │
│ [TAB]                        │
└──────────────────────────────┘
```
- Boş: örnek sorular. Yanıt yok: "Kayıtlarda bulunamadı" (uydurma yok). Yükleniyor: "Aranıyor…". Hata: yeniden dene. Offline: yerel FTS + yerel model çalışır; Gemini yoksa yalnız arama. Yetki dışı toplantılar sonuçta yok.

## 7. Aksiyonlarım
```
┌──────────────────────────────┐
│ Aksiyonlar                   │
│ [Bana atanan][Yaklaşan][Gecikmiş(2)]
│ ☐ Teklifi gönder  Yarın      │  ActionRow
│ ☐ Rapor  ⚠ 2 gün gecikti    │
│ ☑ Sunum hazır                │
│ [TAB]                        │
└──────────────────────────────┘
```
- Satıra dokun: sheet (durum, tarih, kişi ata, toplantıya git). Onay kutusu 44x44. Boş: "Açık aksiyon yok 🎉" yerine metin "Her şey tamam". Offline: yerelde değişir, senkron kuyruğa. Hatırlatma = yerel bildirim.

## 8. Analitik (Yönetici — Daha Fazla)
```
┌──────────────────────────────┐
│ ‹ Analitik   [Ay ▾]          │
│ Toplantı sayısı / süre       │  StatTile + bar grafik
│ Aksiyon tamamlama %          │  halka grafik
│ Gecikenler listesi           │
│ [TAB]                        │
└──────────────────────────────┘
```
- Yönetici değilse erişim yok ("Bu bölüm için yetkiniz yok"). Boş: "Veri yok". Yükleniyor: iskelet. Offline: son yerel veriler + "Güncel olmayabilir". Grafik öğeleri dokunulabilir liste ile erişilebilir.

## 9. Yönetim & Denetim Logları (Yönetici)
```
┌──────────────────────────────┐
│ ‹ Denetim Logları  ⚲        │
│ [Kullanıcı▾][Eylem▾][Tarih▾] │
│ 14:02 Ayşe · Tutanak onayladı│  salt okunur
│ 13:40 Can · PDF dışa aktardı │
│ [TAB]                        │
└──────────────────────────────┘
```
- Eylem türleri: görüntüledi/onayladı/dışa aktardı/sildi. Satır dokun = ayrıntı sheet. Boş: "Kayıt bulunamadı". Hata/offline: yeniden dene; bu liste sunucudan, offline'da yerel son kayıtlar.

## 10. Bildirimler
```
┌──────────────────────────────┐
│ ‹ Bildirimler   Tümünü oku   │
│ ● Onay bekliyor: Scrum Daily │
│ ● Aksiyon yaklaşıyor: Rapor  │
│   Tutanak dağıtıldı          │
│   Toplantı 10:00'da          │
│ [TAB]                        │
└──────────────────────────────┘
```
- Satır ≥64 pt; dokun = ilgili ekrana derin bağlantı. Sola kaydır: okundu. Boş: "Bildirim yok". İzin kapalı: Banner + [Bildirimleri aç]. Offline: yerel bildirimler çalışır, push gelmez.
