# Doğrulama raporu

| Deneme | Gözlenen sonuç |
|---|---|
| npm test | 30 test geçti. Sentetik imzalı ve imzasız tarama, EK-3 karşılaştırması, büro Excel’i, arşiv ve benzer soru testleri eklendi. 25 madde için ayrı hatalı alan denemesi, 10 sentetik senaryo, kimlik, kaşe, takvim, karşılaştırma, Excel ve kaynak araması dahil. |
| npm run build | Next.js üretim derlemesi ve TypeScript geçti. Node SQLite için deneysel özellik uyarısı verdi. |
| npm run test:flow | Geçici veritabanında öğrenci, başka öğrenci, başkan ve ikinci üye senaryosu geçti. |
| Ön kontrol | İmzasız senaryo reddedildi, itiraz ve yeniden yükleme işlendi. Rıza olmadan ve ücretli başvuruda Ek-2 olmadan gönderim engellendi. |
| Yetkiler | Başkasının dosyası ve öğrenciye kapalı sicil fişi erişimi engellendi. İkinci üye onay veremedi. |
| Komisyon | Bir farkla 24 uzlaşılan madde karşılaştırıldı. Önceki kararlar ikinci üyeye açılmadı. |
| Belge arşivi | Yeni sürüm yayımlanınca eski şablonun indirme adresi kapandı. |
| Büro ve danışman | Toplu seçimden 10 kayıt ve başlıklı tek Excel üretildi. Mükerrer gönderim ve aktarım engellendi. Danışman bağlantısı iptalden sonra çalışmadı. |
| node test/mail.mjs | Yerel SMTP önce reddetti. 10 kayıt onaylı kaldı. İkinci denemede kabul edilen e-postanın Excel eki açıldı ve 10 satır doğrulandı. Gerçek alıcıya ileti gönderilmedi. |
| node test/ui.mjs | Chrome ile 1360×960 masaüstü ve 390×844 mobil sayfa, öğrenci ve başkan girişi kontrol edildi. |
| Asistan | Kapsam dışı IMEI sorusu kapandı. Bilinmeyen staj sorusu başkana iletildi. Yanıt sonraki soruda kullanıldı. |

## 29 Aralık 2026 kontrolü

Bütün testler Ollama kapalıyken çalıştırıldı. Sentetik imzalı taramada 19, 20 ve 22 belirsiz kaldı, yanlış ret olmadı. Öğrenci imzası silinen taramada yalnız 22 yanlış çıktı. Yazı tipi temiz iki örnek kullanıldı. El yazısı, telefon fotoğrafı ve gerçek evrak denenmedi. Telefon bildirimi, gerçek SMTP, gerçek Telegram botu ve görsel model bu kontrolün dışında kaldı.

## Son model kontrolü

Ayrı çalıştırılan `TEST_MODEL=1 npm run test:flow` denemesinde yerel Ollama süresinde yanıt vermedi. PDF’den alınan on satır bir model özeti olmadığı için model doğrulaması geçmedi. Metin katmanlı defterler için gün ve sayfa numarasıyla kaynak gösterimi ayrıca test edildi. Canlı servis doğrulaması ile sentetik test sonuçları ayrı değerlendirilmelidir.

## Önceki sürümde yerel model denemesi

Ollama üzerinde Qwen3-VL 2B ile bir sentetik PDF başvuru ve bir sayfalık defter test edildi. Eğitim senaryosu kapalıydı. EK-1 için PDF metni ve görsel model birlikte 21 doğru, 2 yanlış, 2 belirsiz karar üretti. Bunlar modelin verdiği kararların dağılımıdır. Doğruluk oranı olarak yorumlanamaz.

Örnekte gerçek kaşe yerine yazılı bir temsil vardı. Model 19'u yanlış, 20 ve 22'yi belirsiz buldu. Gerçek yükleme tarihi örnek stajdan sonra olduğu için 21 de yanlış çıktı. Defter için 10 satır JSON özeti üretildi. Küçük model metin ve işaretleri yanlış okuyabilir. Son kararı komisyon vermelidir.

Gerçek belge seti, uzun defter performansı, kurum SMTP kutusu, gerçek Telegram botu ve üniversite ağı üzerinden erişim doğrulanmadı. Özgün komisyon verisi olmadan bilimsel başarı ölçülmedi.

## Belge ve sohbet güncellemesi

Belge Merkezi ve SSS üzerinden indirilen onar dosya yerel üniversite kopyalarıyla bayt düzeyinde eşleşti. İki ayrı tarayıcı hesabında doğru, yanlış, düzeltme, sayfa yenileme ve bildirimler doğrulandı. [Öğrenci sohbeti](sohbet.png) ve [komisyon yazışmaları](yazismalar.png) örnek ekranları eklendi. OpenAI istek gövdesi ve yanıt ayrıştırması sahte servis yanıtıyla sınandı. Gerçek API anahtarı kullanılmadı.

## Son tarayıcı kontrolleri

`node test/audit.mjs` iki ayrı tarayıcı oturumunda aynı formu bağımsız değerlendirir. 22. maddede farklı karar verildi. Tek uyuşmazlık filtrelendi, 25 satırlık CSV'de öğrenci adı ve numarası görülmedi. [Örnek rapor](denetim-raporu.png).

`node test/conversations.mjs` öğrenci ve başkan panellerini 320, 390, 768, 844, 1024 ve 1280 piksel genişlikte yatay taşma için sınar. Cumartesi seçimi, ücretli belgeleri, 20 dosya indirmesi, sohbet geçmişi, bildirimden ilgili konuşmaya geçiş ve okunma sayacı doğrulandı.
