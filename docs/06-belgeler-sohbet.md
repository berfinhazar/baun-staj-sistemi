# Resmî belgeler ve sohbet

[Bilgisayar Mühendisliği Bölümü](https://ceng.balikesir.edu.tr/staj) ve [Kalite Yönetim Sistemi](https://kalite.balikesir.edu.tr/formlar) tarafından sunulan dosyalar özgün biçimleriyle belgeler klasöründedir. EK-1A yalnız dönem içindir. Yaz stajı başvurusunda EK-1 ve EK-3 gerekir. Ücretli stajda EK-2 eklenir. Dosya içerikleri otomatik olarak internetten güncellenmez. Başkan yeni sürüm yayımladığında SSS, sohbet ve Belge Merkezi aynı yeni sürüme gider.

| Belge | Sürüm veya kaynak tarihi | Asıl dosya |
|---|---|---|
| EK-1 · Yaz stajı kabul formu | Rev. 01 · 08.07.2026 | [KDYS.FR.0296-EK-1.docx](https://cloud.balikesir.edu.tr/index.php/s/H3mWuCVFkVOW9lh/download) |
| EK-3 · Staj bilgi tablosu | 07.01.2026 | [ek-3.xlsx](https://baunwebapi.balikesir.edu.tr/uploads/1767788265426.xlsx) |
| EK-2 · Öğrenci ve işveren bilgi formu | Rev. 02 · 08.07.2026 | [KDYS.FR.0298-EK-2.docx](https://cloud.balikesir.edu.tr/index.php/s/trzgSnRANgYMLS3/download) |
| Staj defteri kapağı | 21.01.2025 | [staj-defteri-kapak.docx](https://baunwebapi.balikesir.edu.tr/uploads/1737451725959.docx) |
| Staj defteri iç sayfaları | 21.01.2025 | [staj-defteri-sayfalari.docx](https://baunwebapi.balikesir.edu.tr/uploads/1737451849741.docx) |
| Staj sicil fişi | 21.01.2025 | [staj-sicil-fisi.docx](https://baunwebapi.balikesir.edu.tr/uploads/1737451671710.docx) |
| Staj zorunluluk belgesi | 21.01.2025 | [staj-zorunluluk-belgesi.pdf](https://baunwebapi.balikesir.edu.tr/uploads/1737451599930.pdf) |
| Staj yönergesi | 21.01.2025 | [staj-yonergesi.pdf](https://baunwebapi.balikesir.edu.tr/uploads/1737451478850.pdf) |
| Staj el kitabı | 30.04.2026 | [staj-el-kitabi.pdf](https://baunwebapi.balikesir.edu.tr/uploads/1777569601865.pdf) |
| EK-1A · Dönem içi staj kabul formu | Rev. 01 · 08.07.2026 | [KDYS.FR.0297-EK-1A.docx](https://cloud.balikesir.edu.tr/index.php/s/Ph8uWpgB02nvGLF/download) |

## Sohbetin işleyişi

Öğrenci yeni bir sohbet başlatır veya önceki bir konuşmayı seçer. Sorular sunucuda öğrenci ve konuşma kimliğiyle saklanır. Misafir sohbeti geçicidir ve yalnız yerel kaynaklara başvurur. Öğrenci hesabıyla girişte komisyon, öğrenci mesajlarını ve asistan yanıtlarını Yazışmalar bölümünden görür. İkinci denetçi sohbetlere erişemez.

- **Doğru** yanıtı doğrular ve öğrenciye bildirir.
- **Yanlış** geçerli yanıtı kaldırır. Öğrenci geçersiz yanıtı ayrı bir kayıtta görebilir.
- **Yanıtı düzenle** güncel yanıtı kaydeder ve değişikliği bildirir.
- **Yanıtla** cevapsız soruyu sonuçlandırır. Yeni sorular komisyon bildirimlerine eklenir.

Başkan yalnız herkes için uygun, kişisel bilgi içermeyen yanıtlar için genel kullanım kutusunu seçmelidir. Bu seçim olmadığında düzeltme ilgili öğrenciye özgüdür. Öğrenci bildirimlerde soruyu ve yeni yanıtı görür. E-posta ve Telegram etkinse dışarıya yalnız genel uyarı gönderilir.

Aynı şeyi soran bekleyen sorular yanıt ekranında birlikte listelenir. Seçilenlere tek yanıt yazılır ve her öğrenci kendi bildirimini alır. “Hocam bizim staj ne oldu?” sorusunu asistan öğrencinin kendi kaydından yanıtlar, bu soru komisyona gitmez.

Başkan geçmiş soru-cevapları Ayarlar’dan içe aktarır. Dosyada “soru” ve “cevap” sütunları bulunmalı, öğrenci adı veya numarası olmamalıdır.

## OpenAI ayarı

Proje kökündeki .env.local dosyasında OPENAI_API_KEY alanına kendi anahtarınızı yazın. Sunucuyu yeniden başlatın. Anahtar boşsa yerel rehber, komisyon ve bildirimler çalışır. ZIP'e sadece boş .env.example eklenmiştir.

[GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) ve [Responses API](https://developers.openai.com/api/docs/quickstart) kullanılır. Yanıt bütçesi çağrı başına en çok 560 çıktı tokenıdır. Akıl yürütme kapalıdır. Giriş tokenları ayrıca sayılır. Öğrenci başına 24 saat içinde en çok 20 model isteği yapılır. Birebir onaylı yanıtlar ve takvim hesapları yerel kalır. Diğer sorularda model, rehberde yanıt olsa da açıklama üretebilir.

OpenAI etkinse uygun sorularda mevcut soru, aynı sohbetin son üç soru ve yanıtından kısa alıntılar ve en fazla altı kaynak parçası (genel paylaşıma açılmış komisyon yanıtları dahil) API'ye gönderilebilir. Yüklenmiş belgeler, tüm sohbet, profil ve öğrenci listesi gönderilmez. API isteğinde store=false kullanılır. Kişisel veri filtresi tüm kişisel bilgileri tespit edemeyebilir. Eğitim ortamında kişisel bilgi girmeyin. Model erişimi, ücret ve veri işleme koşulları gerçek kullanımdan önce kurum tarafından değerlendirilmelidir.

## Tekrar test

Derlemeden sonra node test/conversations.mjs komutu geçici bir veritabanı ve ayrı tarayıcı oturumları kullanır. API anahtarı ve dış bildirimler bu testte kapalıdır. Dosya eşitliği, onay, yanlış işaretleme, güncelleme, geçmiş ve bildirim kontrol edilir.

## Sohbet asistanında yapılan değişiklikler

- Stajla ilgisiz sorular için “Lütfen stajla ilgili bir soru sorun.” yönlendirmesi eklendi. Bu sorular komisyona yanıt bekleyen soru olarak gönderilmiyor.
- Öğrenci konu değiştirdiğinde son mesajı değerlendiren ve kısa takip sorularında sohbet geçmişinden yararlanan akış düzenlendi.
- Geç başvuru ile başlangıç tarihi hesaplama ayrıldı. Belgeleri geciken öğrencilere komisyona gönderebilecekleri bir mesaj örneği eklendi.
- Defterin PDF olarak yüklenmesi ve sicil fişinin elden teslim edilmesi ayrı adımlarla açıklandı.
- Öğrenci ve misafir konuşmalarında konu değişikliği, geç başvuru ve kaynak kontrolü için otomatik testler eklendi.
