# MoMent Mobil — Bileşen Listesi

Kaynak: `src/ui/tokens.ts`. Tüm etkileşimli öğeler ≥44 pt dokunma alanı (gerekirse `hitSlop`). Her bileşen açık/koyu temayı `useTheme()` ile alır. Metinler Türkçe. Durumlar: default, pressed, disabled, loading (aksi belirtilmedikçe). `accessibilityLabel` zorunlu (ikon-only için).

## Button
- Props: `label`, `variant: primary|secondary|ghost|danger`, `size: md(48)|lg(56)`, `icon?`, `loading?`, `disabled?`, `fullWidth?`, `onPress`.
- primary: magenta gradyan dolgu, beyaz metin, `radius.pill`. secondary: `accentSoft` zemin. ghost: yalnız metin. Pressed: `accentPressed` + %96 ölçek.

## Card
- Props: `children`, `onPress?`, `padding?: md|lg`, `tone?: default|accent|warning`.
- `radius.lg`, `shadow.card` (koyu temada gölge yerine 1px border). Basılabilirse pressed durumu.

## StatTile
- Props: `value`, `label`, `icon`, `trend?`, `tone?: default|danger` (gecikme), `onPress?`.
- 2x2 ızgara (Dashboard 4 sayaç). Min yükseklik 88. Durumlar: loading (iskelet), boş ("0").

## MeetingCard
- Props: `title`, `startsAt`, `type`, `team?`, `place: yuzyuze|online`, `status: planned|recording|processing|draft|approved|distributed`, `participantsCount`, `onPress`.
- Sol rozet = durum rengi; sağda chevron. Min yükseklik 72. Sola kaydır: "Aç/Sil" (sil onaylı). `processing` iken ilerleme çubuğu.

## ActionRow
- Props: `text`, `assignee`, `due?`, `status: open|doing|done|overdue`, `meetingTitle?`, `onToggle`, `onPress`.
- Sol 44x44 onay kutusu (dokunma = tamamla). `overdue`: danger rengi + "N gün gecikti". Uzun bas: tarih/kişi değiştir.

## Chip
- Props: `label`, `selected?`, `icon?`, `onPress?`, `tone?: neutral|accent|success|warning|danger`, `removable?`.
- Yükseklik 36 görsel, hitSlop ile 44. Filtre (Yaklaşan/Tümü/Geçmiş), durum etiketi, ekip filtresi.

## TabBar
- Props: `items[5]` = Ana Sayfa · Toplantılar · Kayıt (orta) · Hafıza · Aksiyonlar, `activeKey`, `badges?`, `onChange`.
- Yükseklik 64 + safe-area. Orta öğe yükseltilmiş 56 pt daire (magenta gradyan, `shadow.record`). Etiket her zaman görünür. Rozet: Aksiyonlar (gecikme sayısı). "Daha Fazla" Ana Sayfa üst sağ menüsünden (Analitik, Denetim Logları, Ekipler, Ayarlar). Kayıt sırasında orta buton kırmızı-pembe nabız.

## RecordButton
- Props: `state: idle|recording|paused|disabled`, `size: 88|56`, `level?: 0..1` (ses seviyesi halkası), `onPress`, `onLongPress?`.
- idle: dolu daire + mikrofon. recording: durdur karesi + nabız halkası seviyeye göre. paused: devam (play) ikonu. Haptic her geçişte. Alt orta, başparmak erişimli; kaza ile durdurmayı önlemek için durdurma = onay sheet'i veya basılı tut 600 ms.

## SegmentTimeline
- Props: `segments: {index, startSec, endSec, status: recording|queued|transcribing|reporting|done|error|skipped}[]`, `currentIndex`, `onSegmentPress`.
- Yatay kaydırmalı 5 dk dilim şeritleri; her biri durum rengi + ikon. `error`: dokun → "Yeniden dene". Dilim sırası kalıcı; kesintiden sonra kalanlar sürer.

## StepProgress
- Props: `steps: [Kayıt & Notlar, Transkript, Özet & Aksiyonlar, MoMent Tutanağı]`, `current`, `completed[]`, `onStepPress`.
- Üstte 4 noktalı sabit çubuk; mevcut adım etiketli. Tutanak alt durumu: Taslak → Onay → Dağıtım. Kilitli adım soluk.

## Banner (KVKK)
- Props: `kind: kvkk|offline|warning|error|info`, `title`, `items?` (kvkk: Aydınlatma onayı ✓, PII maskeleme ✓, İmha tarihi), `action?`, `dismissible?`.
- KVKK şeridi çalışma alanı üstünde daraltılabilir; eksik onay = warning tonu + "Onayı al" eylemi. offline: "Çevrimdışı — yerel çalışıyor".

## Player
- Props: `uri`, `positionSec`, `durationSec`, `rate: 0.75|1|1.25|1.5|2`, `playing`, `onSeek`, `onSkip(±15)`, `onRate`.
- Alt sabit 72 pt (sekme çubuğunun üstünde). Geri/ileri 15 sn, hız çipi, ilerleme çubuğu (sürükleme alanı 44). Transkriptte konuşulan kelime vurgusu `accentSoft`. Ses silinmişse (dilim işlendi) gizlenir: "Ses saklanmadı".

## Yardımcı
- `TextField` (48 yükseklik, hata metni), `SegmentedControl` (Yerel/Gemini motor seçimi, Yüz yüze/Çevrimiçi), `EmptyState` (ikon+metin+CTA), `Skeleton`, `BottomSheet`, `Toast`, `LevelMeter`, `LiveReportCard` (dilim raporu: özet/karar/aksiyon/not).
