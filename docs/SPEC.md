# MoMent Mobil — Ürün Şartnamesi (v0.1)

Ürün: **MoMent – Toplantı Asistanı** mobil uygulaması (iOS + Android). Mevcut web arayüzünün (canlıda değil, API yok) mobil karşılığıdır.
Temel vaat: toplantıyı kaydet → cihazın içinde yazıya dök → özet / karar / aksiyon çıkar → tutanak olarak onayla ve dağıt. İnternetsiz çalışır.

## 1. Hedefler (değişmez kısıtlar)
| Hedef | Ölçüt |
|---|---|
| Hafif | Kurulum paketi ≤ 40 MB. AI modelleri pakete GÖMÜLMEZ, ilk kullanımda indirilir. |
| Hızlı | Soğuk açılış ≤ 2 sn, ekran geçişi ≤ 100 ms, listeler sanal (virtualized). |
| Kesintisiz | Tüm temel akış (kayıt, not, aksiyon, arama) internetsiz çalışır; internet gelince otomatik senkron. Kayıt sırasında çökme/arama/kilit olsa da ses kaybolmaz. |
| Depolama | Uygulama toplam **≤ 2 GB** veri tutar (modeller dahil). Video **kaydedilmez**; yalnız ses alınır ve dilim işlenince silinir (bkz. §4.1). |
| Gizli | Ses varsayılan olarak cihazda kalır. KVKK: aydınlatma onayı, PII maskeleme, otomatik imha tarihi. |

## 2. Rol ve kimlik
- Üyelik girişi: e-posta + şifre, Apple / Google ile giriş, biyometrik kilit (opsiyonel).
- Roller: **Yönetici**, **Üye**. (Ekran görüntülerinde "Test Yöneticisi / Yönetici".) Yönetici: Analitik, Yönetim & Denetim Logları, ekip yönetimi.
- Katılımcı: firmadan kişi (arama) veya dış katılımcı ("Ad, e-posta").

## 3. Ekranlar (web SS → mobil karşılık)
Gezinme: alt sekmeler **Ana Sayfa · Toplantılar · ● Kayıt (ortada büyük buton) · Hafıza · Aksiyonlar**; "Daha Fazla" menüsü: Analitik, Yönetim & Denetim Logları, Ekipler, Ayarlar. Açık/Koyu tema.

1. **Dashboard (Ana Sayfa)**
   - Sıradaki toplantı kartı (yoksa "Toplantı planla" CTA).
   - 4 sayaç: Bu ayki toplantı · Dökümü hazır · Açık aksiyonum (gecikme) · Onay bekleyen.
   - "Sizi bekleyenler" (onay bekleyen tutanaklar).
   - Toplantılarım (Yaklaşan / Geçmiş), Aksiyonlar (Bana atanan / Süresi yaklaşan) kısa listeleri.
   - Mini takvim (toplantı günleri noktalı), "Hafızaya sor" kısayolu, bildirim zili, tema anahtarı.
2. **Toplantılarım**
   - Ay / Hafta takvim görünümü + liste görünümü (mobilde varsayılan liste + mini takvim).
   - Filtreler: Yaklaşan / Tümü / Geçmiş, arama, ekip, tür, sıralama. Dışa aktar. Takvim bağlantıları (iCal/Google/Outlook — v2).
   - Sol menüdeki **Ekipler** (Arge, Satış Ekibi, + Yeni grup) mobilde filtre/sekme olur.
3. **Yeni Toplantı / Canlı Kayıt**
   - Alanlar: Toplantı adı*, Tür (Diğer, Arge Proje Toplantısı, Scrum Daily, Yönetim Kurulu, Satış, Müşteri Desteği — tür tutanak şablonunu belirler), Tarih-saat (+ "Şimdi / 1 saat sonra / Yarın 09:00"), Ortam (Yüz yüze / Çevrimiçi), Ekip/grup, Proje, Katılımcılar, Gündem (satır satır).
   - **Yapay zekâ motoru seçimi:** *Yerel model (internetsiz, gizli toplantılar için)* veya *Gemini (bulut, ücretsiz, en iyi kalite)*. Kayıt ekranında da değiştirilebilir.
   - Eylemler: **Oluştur ve canlı kayda başla** · **Oluştur ve kayıt yükle** (cihazdan ses dosyası) · Vazgeç.
4. **Canlı Kayıt** (yeni, SS'te yok ama gerekli): büyük kayıt butonu, süre, ses seviyesi, duraklat/devam, kayıt sırasında zaman damgalı not alma, yer imi ("bu önemli"). Ekran kapalıyken arka planda kayıt sürer.
5. **Toplantı Çalışma Alanı** — 4 adımlı akış:
   1. Kayıt & Notlar → 2. Transkript → 3. Özet & Aksiyonlar → 4. **MoMent Tutanağı** (Taslak → Onay → Dağıtım).
   - Üst bilgi: tür, proje, tarih, ortam, motor, katılımcılar; KVKK şeridi (Aydınlatma onayı ✓, PII maskeleme ✓, Otomatik imha tarihi).
   - Şablon seçimi ("Toplantı türüne göre"), taslak üret, düzenle, **Toplantı Sahibi Onayla**, PDF / DOCX dışa aktar, katılımcılara dağıt.
   - Alt sabit ses oynatıcı (hız, ileri/geri, transkriptte konuşan kelimeyi vurgulama).
6. **Toplantı Hafızası**: "Soru sor" (kaynak göstererek yanıt; kayıtta yoksa "bulunamadı" der, uydurmaz) ve "Kelimeyle ara". Hızlı sorular, son sorular + Temizle. Erişim yetkisine göre filtreli.
7. **Aksiyonlarım**: Bana atanan / Süresi yaklaşan / Gecikmiş; durum değiştir, tarih ver, kişi ata, toplantıya git. Yerel bildirimle hatırlatma.
8. **Analitik** (Yönetici): toplantı sayısı/süre, aksiyon tamamlama oranı, gecikenler. Basit grafikler.
9. **Yönetim & Denetim Logları** (Yönetici): kim neyi ne zaman gördü/onayladı/dışa aktardı/sildi; salt okunur liste + filtre.
10. **Bildirimler**: onay bekliyor, aksiyon yaklaşıyor/gecikti, tutanak dağıtıldı, toplantı hatırlatma. Push (FCM/APNs) + yerel.

## 4. Yapay zekâ (cihaz içi) gereksinimleri
- **Transkripsiyon:** cihazda çalışan Whisper (whisper.cpp). Türkçe öncelikli. Model ilk kullanımda indirilir (Wi-Fi uyarısı). Uzun kayıt parça parça (chunk) işlenir, ilerleme gösterilir, kaldığı yerden devam eder.
- **Özet / karar / aksiyon / not çıkarımı:** iki motor:
  - *Yerel:* cihazda küçük kuantize LLM (llama.cpp). İsteğe bağlı indirme. Zayıf cihazda otomatik olarak devre dışı + uyarı.
  - *Gemini (bulut):* yalnızca **metin** gönderilir (ses asla gitmez), PII önce maskelenir. API anahtarı backend üzerinden (istemciye gömülmez).
- **PII maskeleme:** TC kimlik, telefon, e-posta, IBAN, kart no — kural tabanlı (regex), AI'dan önce çalışır.
- **Hafıza (soru-cevap):** cihazda tam metin arama (FTS5) + embedding'siz hafif sıralama ile başla; kaynak parçaları (toplantı + zaman damgası) LLM'e verilir. Kayıtta cevap yoksa "bulunamadı".
- Cihaz yeteneğine göre otomatik öneri: zayıf cihaz → küçük model veya Gemini; pil %20 altı → ağır işlemi ertele; şarjdaysa işle.

### 4.1 Dilimli (5 dk) raporlama — karar
Uzun (ör. 40 dk+) toplantılar tek parça kaydedilip saklanmaz. Akış:
1. Kayıt **5 dakikalık dilimlere** bölünür (yalnız ses, 16 kHz mono AAC ≈ 0,25 MB/dk).
2. Her dilim bitince hemen yazıya dökülür → PII maskelenir → **dilim raporu** (özet, kararlar, aksiyonlar, notlar) üretilir ve çalışma alanında "Canlı rapor" olarak görünür.
3. Dilimin transkripti ve raporu kalıcı saklanır (metin çok küçüktür); **dilimin ses dosyası başarıyla işlenince silinir** (varsayılan). Ayar: "Sesi sakla" açılırsa depolama bütçesi uyarısı gösterilir.
4. Toplantı bitince **toplu rapor**: tüm dilim raporları + transkriptler birleştirilir, tekrarlar ve çelişkiler giderilir (örn. dilim 2'de alınan karar dilim 6'da değiştiyse son hali geçerli), aksiyonlar tekilleştirilir; "revize edilmiş nihai rapor" tutanak taslağı olur.
5. Depolama koruması: boş alan < 500 MB ise kayıt öncesi uyarı; uygulama verisi 2 GB'a yaklaşınca en eski ses/model önbelleği silinmeyi önerir. Dilim sırası/numarası kalıcıdır; kesinti sonrası kalan dilimler işlenmeye devam eder.
6. Not: Mobil işletim sistemleri başka uygulamanın (Zoom/Meet/Teams) sesini yakalamaya izin vermez. Çevrimiçi toplantıda ses **mikrofon + hoparlör** üzerinden alınır; kalite için kulaklık değil hoparlör önerilir. Bu sınırlama kullanıcıya açıkça gösterilir.

## 5. KVKK / güvenlik
Aydınlatma onayı (toplantı başına, katılımcı bilgilendirme metni); PII maskeleme; otomatik imha (varsayılan 90 gün, ayarlanabilir) — ses + transkript silinir, tutanak kalır; yerel veritabanı şifreli (SQLCipher / Keychain-Keystore anahtarı); TLS; rol bazlı erişim (RLS); tüm kritik eylemler denetim loguna yazılır; cihaz kaybında uzaktan oturum kapatma.

## 6. Kapsam dışı (v1)
Canlı (eşzamanlı) transkript gösterimi, takvim iki yönlü senkron, video toplantı entegrasyonu, çok dilli arayüz (yalnız Türkçe; metinler i18n dosyasında tutulur).

## 7. Kararlar ve açık sorular
**Karar verildi:**
- Gemini: **şirket anahtarı** backend'de (Edge Function), istemciye gömülmez; kullanıcı/org başına kota.
- Ekip: yönetici ekibi **davet kodu ve e-posta** ile ekler.
- Veri yerleşimi: ses cihazda kalır (dilim işlenince silinir); sunucuya yalnız meta veri + dilim/nihai rapor + onaylı tutanak. Transkript senkronu varsayılan kapalı, org ayarıyla açılabilir.

**Hâlâ açık:**
1. Web sitesi de yeniden mi yapılacak? (Backend'i ortak kullanabilmek için API sözleşmesi en baştan yazılır.)
